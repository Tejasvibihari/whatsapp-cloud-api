const crypto = require('crypto');
const ApiError = require('../../utils/ApiError');
const env = require('../../config/env');
const { ROLES } = require('../../constants/roles');
const { signAuthToken } = require('../../utils/jwt');
const SuperAdmin = require('./superAdmin.model');
const SuperSettings = require('./superSettings.model');
const Admin = require('../admin/admin.model');
const AdminSettings = require('../admin/adminSettings.model');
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
  };
}

async function listAdmins() {
  const admins = await Admin.find({}).sort({ createdAt: -1 });
  return admins.map(formatAdminRecord);
}

async function createAdmin(superAdminId, payload) {
  const { name, password, businessName } = payload;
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

  const admin = await Admin.create({
    name: name.trim(),
    ...(email && { email }),
    ...(mobileNumber && { mobileNumber }),
    password,
    businessName: businessName ? businessName.trim() : '',
    createdBy: superAdminId,
  });

  await AdminSettings.create({ admin: admin._id });

  return formatAdminRecord(admin);
}

async function updateAdminStatus(adminId, { status, isActive }) {
  const nextIsActive =
    typeof isActive === 'boolean' ? isActive : status === 'active';

  const admin = await Admin.findByIdAndUpdate(
    adminId,
    { $set: { isActive: nextIsActive } },
    { returnDocument: 'after', runValidators: true }
  );

  if (!admin) {
    throw new ApiError(404, 'Admin not found');
  }

  return formatAdminRecord(admin);
}

async function deleteAdmin(adminId) {
  const admin = await Admin.findByIdAndDelete(adminId);
  if (!admin) {
    throw new ApiError(404, 'Admin not found');
  }
  await AdminSettings.deleteOne({ admin: admin._id });
  // Frees the phone numbers so they can be connected again elsewhere.
  await WhatsAppAccount.deleteMany({ admin: admin._id });
  await MetaAccount.deleteMany({ admin: admin._id });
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
  updateAdminStatus,
  deleteAdmin,
};
