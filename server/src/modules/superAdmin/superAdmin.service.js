const ApiError = require('../../utils/ApiError');
const { ROLES } = require('../../constants/roles');
const { signAuthToken } = require('../../utils/jwt');
const SuperAdmin = require('./superAdmin.model');
const SuperSettings = require('./superSettings.model');

const ALLOWED_SETTINGS_FIELDS = [
  'platformName',
  'supportEmail',
  'defaultCurrency',
  'defaultTrialDays',
  'allowAdminRegistration',
  'maintenanceMode',
  'webhookBaseUrl',
];

async function registerSuperAdmin({ name, email, password }) {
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

module.exports = {
  registerSuperAdmin,
  loginSuperAdmin,
  getProfile,
  changePassword,
  getSettings,
  updateSettings,
};
