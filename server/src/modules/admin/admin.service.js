const ApiError = require('../../utils/ApiError');
const { ROLES } = require('../../constants/roles');
const { signAuthToken } = require('../../utils/jwt');
const Admin = require('./admin.model');
const AdminSettings = require('./adminSettings.model');
const { normalizeMobile } = require('./admin.validation');
const { computeAdminAccess } = require('./adminAccess');
const { encrypt } = require('../../utils/crypto');
const connectionService = require('../whatsapp/connection.service');

const ALLOWED_SETTINGS_FIELDS = [
  'whatsappPhoneNumberId',
  'whatsappBusinessAccountId',
  'whatsappGraphApiVersion',
  'metaAccessToken',
  'webhookVerifyToken',
  'autoReplyEnabled',
  'autoReplyMessage',
  'timezone',
];

async function registerAdmin({ name, email, mobileNumber, password, businessName }) {
  const normalizedEmail = email.toLowerCase().trim();
  const normalizedMobile = normalizeMobile(mobileNumber);

  const existing = await Admin.findOne({
    $or: [{ email: normalizedEmail }, { mobileNumber: normalizedMobile }],
  });

  if (existing) {
    const conflictField =
      existing.email === normalizedEmail ? 'email' : 'mobile number';
    throw new ApiError(409, `Admin with this ${conflictField} already exists`);
  }

  const admin = await Admin.create({
    name: name.trim(),
    email: normalizedEmail,
    mobileNumber: normalizedMobile,
    password,
    businessName: businessName ? businessName.trim() : '',
  });

  const settings = await AdminSettings.create({
    admin: admin._id,
  });

  const token = signAuthToken(
    { id: admin._id.toString(), email: admin.email },
    ROLES.ADMIN
  );

  return { admin, settings, token };
}

async function loginAdmin({ identifier, email, mobileNumber, password }) {
  const rawLogin = (identifier || email || mobileNumber || '').trim();
  const isEmail = rawLogin.includes('@');

  const query = isEmail
    ? { email: rawLogin.toLowerCase() }
    : { mobileNumber: normalizeMobile(rawLogin) };

  const admin = await Admin.findOne(query).select('+password').populate('plan');
  if (!admin) {
    throw new ApiError(401, 'Invalid credentials');
  }

  const isPasswordValid = await admin.comparePassword(password);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid credentials');
  }

  admin.lastLoginAt = new Date();
  await admin.save();

  const settings = await AdminSettings.findOne({ admin: admin._id });
  const token = signAuthToken(
    { id: admin._id.toString(), email: admin.email },
    ROLES.ADMIN
  );

  const adminPayload = {
    ...admin.toJSON(),
    id: admin._id.toString(),
    access: computeAdminAccess(admin),
  };

  return { admin: adminPayload, settings, token };
}

async function getProfile(adminId) {
  const admin = await Admin.findById(adminId).populate('plan');
  if (!admin) {
    throw new ApiError(404, 'Admin not found');
  }
  return {
    ...admin.toJSON(),
    id: admin._id.toString(),
    access: computeAdminAccess(admin),
  };
}

async function changePassword(adminId, { currentPassword, newPassword }) {
  const admin = await Admin.findById(adminId).select('+password');
  if (!admin) {
    throw new ApiError(404, 'Admin not found');
  }

  const isMatch = await admin.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  admin.password = newPassword;
  await admin.save();
}

async function getSettings(adminId) {
  let settings = await AdminSettings.findOne({ admin: adminId });
  if (!settings) {
    settings = await AdminSettings.create({ admin: adminId });
  }
  return settings;
}

async function updateSettings(adminId, payload) {
  const updates = {};
  for (const field of ALLOWED_SETTINGS_FIELDS) {
    if (payload[field] !== undefined) {
      updates[field] = payload[field];
    }
  }

  // The token is write-only: encrypted at rest, never returned by the API.
  // Leave it out (or send "") to keep the saved one; send null to remove it.
  if ('metaAccessToken' in updates) {
    const token = updates.metaAccessToken;
    if (token === null) {
      updates.metaAccessToken = '';
    } else if (typeof token === 'string' && token.trim()) {
      updates.metaAccessToken = encrypt(token.trim());
    } else {
      delete updates.metaAccessToken;
    }
  }

  const settings = await AdminSettings.findOneAndUpdate(
    { admin: adminId },
    { $set: updates },
    { returnDocument: 'after', upsert: true, runValidators: true }
  );

  connectionService.forget(adminId);
  return settings;
}

/** Updates name / email (and for admins mobile number and business name). */
async function updateProfile(Model, id, body, fields) {
  const doc = await Model.findById(id);
  if (!doc) throw new ApiError(404, 'Account not found');
  for (const f of fields) {
    if (body[f] === undefined) continue;
    let v = typeof body[f] === 'string' ? body[f].trim() : body[f];
    if (f === 'email') v = v ? String(v).toLowerCase() : undefined;
    if (f === 'mobileNumber') v = v ? normalizeMobile(v) : undefined;
    doc[f] = v;
  }
  if (!doc.name || doc.name.length < 2) throw new ApiError(400, 'Name must be at least 2 characters');
  try {
    await doc.save();
  } catch (error) {
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0] === 'mobileNumber' ? 'mobile number' : 'email';
      throw new ApiError(409, `That ${field} is already used by another account.`);
    }
    if (error.name === 'ValidationError') throw new ApiError(400, Object.values(error.errors)[0].message);
    throw error;
  }
  return doc;
}

const updateAdminProfile = (adminId, body) => updateProfile(Admin, adminId, body, ['name', 'email', 'mobileNumber', 'businessName']);


module.exports = {
  registerAdmin,
  loginAdmin,
  getProfile,
  changePassword,
  getSettings,
  updateSettings,
  updateAdminProfile,
  updateProfile,
};
