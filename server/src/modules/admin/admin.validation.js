const EMAIL_REGEX = /^\S+@\S+\.\S+$/;
const MOBILE_REGEX = /^\+?[0-9]{7,15}$/;

function normalizeMobile(value) {
  return String(value).replace(/[\s-]/g, '').trim();
}

function validateRegister(body) {
  const errors = [];
  if (!body.name || typeof body.name !== 'string' || body.name.trim().length < 2) {
    errors.push('Name is required and must be at least 2 characters');
  }
  if (!body.email || !EMAIL_REGEX.test(String(body.email).trim())) {
    errors.push('Valid email is required');
  }
  if (
    !body.mobileNumber ||
    !MOBILE_REGEX.test(normalizeMobile(body.mobileNumber))
  ) {
    errors.push('Valid mobileNumber (7-15 digits, optional +) is required');
  }
  if (!body.password || typeof body.password !== 'string' || body.password.length < 6) {
    errors.push('Password is required and must be at least 6 characters');
  }
  return errors;
}

function validateLogin(body) {
  const errors = [];
  const rawIdentifier = body.identifier || body.email || body.mobileNumber;

  if (!rawIdentifier || typeof rawIdentifier !== 'string') {
    errors.push('Email or mobileNumber (or identifier) is required');
  } else {
    const trimmed = rawIdentifier.trim();
    const isEmail = EMAIL_REGEX.test(trimmed);
    const isMobile = MOBILE_REGEX.test(normalizeMobile(trimmed));
    if (!isEmail && !isMobile) {
      errors.push('Provide a valid email or mobile number');
    }
  }

  if (!body.password || typeof body.password !== 'string') {
    errors.push('Password is required');
  }
  return errors;
}

function validateChangePassword(body) {
  const errors = [];
  if (!body.currentPassword || typeof body.currentPassword !== 'string') {
    errors.push('Current password is required');
  }
  if (
    !body.newPassword ||
    typeof body.newPassword !== 'string' ||
    body.newPassword.length < 6
  ) {
    errors.push('New password is required and must be at least 6 characters');
  }
  return errors;
}

function validateUpdateSettings(body) {
  const errors = [];
  const idFields = {
    whatsappPhoneNumberId: 'Phone Number ID',
    whatsappBusinessAccountId: 'WhatsApp Business Account ID',
  };

  for (const [field, label] of Object.entries(idFields)) {
    const value = body[field];
    if (value !== undefined && value !== '' && !/^\d{5,25}$/.test(String(value).trim())) {
      errors.push(`${label} must contain only digits`);
    }
  }

  const token = body.metaAccessToken;
  if (token !== undefined && token !== null && typeof token !== 'string') {
    errors.push('Access token must be a string');
  }
  if (typeof token === 'string' && /\s/.test(token.trim())) {
    errors.push('Access token cannot contain spaces');
  }
  const verify = body.webhookVerifyToken;
  if (verify !== undefined && verify !== '' && !/^[A-Za-z0-9_-]{8,100}$/.test(String(verify))) {
    errors.push('Webhook verify token must be 8-100 letters, numbers, "-" or "_"');
  }
  return errors;
}

module.exports = {
  normalizeMobile,
  validateUpdateSettings,
  validateRegister,
  validateLogin,
  validateChangePassword,
};
