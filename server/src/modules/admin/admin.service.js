const ApiError = require('../../utils/ApiError');
const { ROLES } = require('../../constants/roles');
const { signAuthToken } = require('../../utils/jwt');
const Admin = require('./admin.model');
const AdminSettings = require('./adminSettings.model');
const { normalizeMobile } = require('./admin.validation');
const { encrypt } = require('../../utils/crypto');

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

  const admin = await Admin.findOne(query).select('+password');
  if (!admin) {
    throw new ApiError(401, 'Invalid credentials');
  }
  if (!admin.isActive) {
    throw new ApiError(403, 'Account is deactivated');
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

  return { admin, settings, token };
}

async function getProfile(adminId) {
  const admin = await Admin.findById(adminId);
  if (!admin) {
    throw new ApiError(404, 'Admin not found');
  }
  return admin;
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

  return settings;
}

module.exports = {
  registerAdmin,
  loginAdmin,
  getProfile,
  changePassword,
  getSettings,
  updateSettings,
};
