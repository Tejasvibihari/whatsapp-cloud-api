const crypto = require('crypto');
const ApiError = require('../../utils/ApiError');
const env = require('../../config/env');
const { ROLES } = require('../../constants/roles');
const { signAuthToken } = require('../../utils/jwt');
const SuperAdmin = require('./superAdmin.model');
const SuperSettings = require('./superSettings.model');
const Admin = require('../admin/admin.model');
const AdminSettings = require('../admin/adminSettings.model');
const { computeAdminAccess } = require('../admin/adminAccess');
const Plan = require('../plans/plan.model');
const { recordAudit } = require('../auditLogs/auditLog.service');
const WhatsAppAccount = require('../accounts/account.model');
const MetaAccount = require('../accounts/metaAccount.model');
const { normalizeMobile } = require('../admin/admin.validation');

const ALLOWED_SETTINGS_FIELDS = [
  'platformName',
  'supportEmail',
  'defaultCurrency',
  'defaultTrialDays',
  'allowAdminRegistration',
  'maintenanceMode',
  'webhookBaseUrl',
];

function verifySignupPin(providedPin) {
  const expected = env.superAdminSignupPin;
  if (!expected) {
    throw new ApiError(500, 'Super admin signup PIN is not configured');
  }
  const a = Buffer.from(String(providedPin).trim());
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new ApiError(403, 'Invalid signup PIN');
  }
}

async function registerSuperAdmin({ name, email, password, signupPin }) {
  verifySignupPin(signupPin);

  const normalizedEmail = email.toLowerCase().trim();
  const existing = await SuperAdmin.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ApiError(409, 'Super admin with this email already exists');
  }

  const superAdmin = await SuperAdmin.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
  });

  const settings = await SuperSettings.create({
    superAdmin: superAdmin._id,
    supportEmail: normalizedEmail,
  });

  const token = signAuthToken(
    { id: superAdmin._id.toString(), email: superAdmin.email },
    ROLES.SUPER_ADMIN
  );

  return { superAdmin, settings, token };
}

async function loginSuperAdmin({ email, password }) {
  const normalizedEmail = email.toLowerCase().trim();
  const superAdmin = await SuperAdmin.findOne({ email: normalizedEmail }).select(
    '+password'
  );

  if (!superAdmin) {
    throw new ApiError(401, 'Invalid email or password');
  }
  if (!superAdmin.isActive) {
    throw new ApiError(403, 'Account is deactivated');
  }

  const isPasswordValid = await superAdmin.comparePassword(password);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password');
  }

  superAdmin.lastLoginAt = new Date();
  await superAdmin.save();

  const settings = await SuperSettings.findOne({ superAdmin: superAdmin._id });
  const token = signAuthToken(
    { id: superAdmin._id.toString(), email: superAdmin.email },
    ROLES.SUPER_ADMIN
  );

  return { superAdmin, settings, token };
}

async function getProfile(superAdminId) {
  const superAdmin = await SuperAdmin.findById(superAdminId);
  if (!superAdmin) {
    throw new ApiError(404, 'Super admin not found');
  }
  return superAdmin;
}

async function changePassword(superAdminId, { currentPassword, newPassword }) {
  const superAdmin = await SuperAdmin.findById(superAdminId).select('+password');
  if (!superAdmin) {
    throw new ApiError(404, 'Super admin not found');
  }

  const isMatch = await superAdmin.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  superAdmin.password = newPassword;
  await superAdmin.save();
}

async function getSettings(superAdminId) {
  let settings = await SuperSettings.findOne({ superAdmin: superAdminId });
  if (!settings) {
    settings = await SuperSettings.create({ superAdmin: superAdminId });
  }
  return settings;
}

async function updateSettings(superAdminId, payload) {
  const updates = {};
  for (const field of ALLOWED_SETTINGS_FIELDS) {
    if (payload[field] !== undefined) {
      updates[field] = payload[field];
    }
  }

  const settings = await SuperSettings.findOneAndUpdate(
    { superAdmin: superAdminId },
    { $set: updates },
    { returnDocument: 'after', upsert: true, runValidators: true }
  );

  return settings;
}

function resolveAdminContact({ identifier, email, mobileNumber }) {
  let resolvedEmail = email ? email.toLowerCase().trim() : undefined;
  let resolvedMobile = mobileNumber ? normalizeMobile(mobileNumber) : undefined;

  if (identifier && String(identifier).trim()) {
    const trimmed = String(identifier).trim();
    if (trimmed.includes('@')) {
      resolvedEmail = trimmed.toLowerCase();
    } else {
      resolvedMobile = normalizeMobile(trimmed);
    }
  }

  return {
    email: resolvedEmail || undefined,
    mobileNumber: resolvedMobile || undefined,
  };
}

function formatAdminRecord(adminDoc) {
  const obj = adminDoc.toJSON ? adminDoc.toJSON() : adminDoc;
  return {
    ...obj,
    id: obj._id.toString(),
    status: obj.isActive ? 'active' : 'suspended',
    lastActiveAt: obj.lastLoginAt || null,
    access: computeAdminAccess(adminDoc),
  };
}

async function listAdmins() {
  const admins = await Admin.find({}).populate('plan').sort({ createdAt: -1 });
  return admins.map(formatAdminRecord);
}

async function resolvePlanAssignment({ planId, planStartDate, planEndDate, subscriptionStatus }) {
  if (!planId) return null;
  const plan = await Plan.findById(planId);
  if (!plan) throw new ApiError(404, 'Selected plan not found');

  const start = planStartDate ? new Date(planStartDate) : new Date();
  if (Number.isNaN(start.getTime())) throw new ApiError(400, 'Invalid planStartDate');

  let end;
  if (planEndDate) {
    end = new Date(planEndDate);
    if (Number.isNaN(end.getTime())) throw new ApiError(400, 'Invalid planEndDate');
  } else {
    end = new Date(start.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);
  }

  if (end.getTime() < start.getTime()) {
    throw new ApiError(400, 'Plan end date must be after start date');
  }

  return {
    plan: plan._id,
    planName: plan.name,
    planStartDate: start,
    planEndDate: end,
    subscriptionStatus: subscriptionStatus || 'active',
  };
}

async function createAdmin(superAdminId, payload, actor = null) {
  const { name, password, businessName, planId, planStartDate, planEndDate, subscriptionStatus } = payload;
  const { email, mobileNumber } = resolveAdminContact(payload);

  const orConditions = [];
  if (email) orConditions.push({ email });
  if (mobileNumber) orConditions.push({ mobileNumber });

  if (orConditions.length > 0) {
    const existing = await Admin.findOne({ $or: orConditions });
    if (existing) {
      const conflictField =
        email && existing.email === email ? 'email' : 'mobile number';
      throw new ApiError(409, `Admin with this ${conflictField} already exists`);
    }
  }

  const assignment = await resolvePlanAssignment({
    planId,
    planStartDate,
    planEndDate,
    subscriptionStatus,
  });

  const admin = await Admin.create({
    name: name.trim(),
    ...(email && { email }),
    ...(mobileNumber && { mobileNumber }),
    password,
    businessName: businessName ? businessName.trim() : '',
    createdBy: superAdminId,
    ...(assignment && {
      plan: assignment.plan,
      planStartDate: assignment.planStartDate,
      planEndDate: assignment.planEndDate,
      subscriptionStatus: assignment.subscriptionStatus,
    }),
  });

  await AdminSettings.create({ admin: admin._id });
  await admin.populate('plan');

  await recordAudit({
    actor,
    action: 'admin.created',
    targetType: 'admin',
    targetId: admin._id,
    targetLabel: admin.email || admin.mobileNumber || admin.name,
    details: assignment
      ? `Created admin with ${assignment.planName} plan`
      : 'Created admin without plan',
  });

  return formatAdminRecord(admin);
}

async function assignAdminPlan(adminId, payload, actor = null) {
  const admin = await Admin.findById(adminId);
  if (!admin) {
    throw new ApiError(404, 'Admin not found');
  }

  if (payload.planId === null || payload.subscriptionStatus === 'none' || payload.subscriptionStatus === 'cancelled') {
    admin.plan = payload.planId === null ? null : admin.plan;
    if (payload.planId === null) {
      admin.planStartDate = null;
      admin.planEndDate = null;
    }
    admin.subscriptionStatus = payload.subscriptionStatus || 'none';
  } else {
    const assignment = await resolvePlanAssignment(payload);
    if (!assignment) {
      throw new ApiError(400, 'planId is required');
    }
    admin.plan = assignment.plan;
    admin.planStartDate = assignment.planStartDate;
    admin.planEndDate = assignment.planEndDate;
    admin.subscriptionStatus = assignment.subscriptionStatus;
  }

  if (payload.restrictionReason !== undefined) {
    admin.restrictionReason = String(payload.restrictionReason || '').trim();
  }

  await admin.save();
  await admin.populate('plan');

  await recordAudit({
    actor,
    action: 'plan.assigned',
    targetType: 'admin',
    targetId: admin._id,
    targetLabel: admin.email || admin.mobileNumber || admin.name,
    details: admin.plan
      ? `Plan: ${admin.plan.name} (${admin.subscriptionStatus})`
      : `Subscription set to ${admin.subscriptionStatus}`,
  });

  return formatAdminRecord(admin);
}

async function updateAdminStatus(adminId, { status, isActive, restrictionReason }, actor = null) {
  const nextIsActive =
    typeof isActive === 'boolean' ? isActive : status === 'active';

  const updates = { isActive: nextIsActive };
  if (restrictionReason !== undefined) {
    updates.restrictionReason = String(restrictionReason || '').trim();
  } else if (nextIsActive) {
    updates.restrictionReason = '';
  }

  const admin = await Admin.findByIdAndUpdate(
    adminId,
    { $set: updates },
    { returnDocument: 'after', runValidators: true }
  ).populate('plan');

  if (!admin) {
    throw new ApiError(404, 'Admin not found');
  }

  await recordAudit({
    actor,
    action: nextIsActive ? 'admin.reactivated' : 'admin.suspended',
    targetType: 'admin',
    targetId: admin._id,
    targetLabel: admin.email || admin.mobileNumber || admin.name,
    details: nextIsActive ? 'Account reactivated' : (updates.restrictionReason || 'Account suspended'),
  });

  return formatAdminRecord(admin);
}

async function deleteAdmin(adminId, actor = null) {
  const admin = await Admin.findByIdAndDelete(adminId);
  if (!admin) {
    throw new ApiError(404, 'Admin not found');
  }
  await AdminSettings.deleteOne({ admin: admin._id });
  // Frees the phone numbers so they can be connected again elsewhere.
  await WhatsAppAccount.deleteMany({ admin: admin._id });
  await MetaAccount.deleteMany({ admin: admin._id });

  await recordAudit({
    actor,
    action: 'admin.removed',
    targetType: 'admin',
    targetId: admin._id,
    targetLabel: admin.email || admin.mobileNumber || admin.name,
    details: 'Admin account deleted',
  });
}

module.exports = {
  registerSuperAdmin,
  loginSuperAdmin,
  getProfile,
  changePassword,
  getSettings,
  updateSettings,
  listAdmins,
  createAdmin,
  assignAdminPlan,
  updateAdminStatus,
  deleteAdmin,
};
