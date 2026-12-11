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

module.exports = {
  normalizeMobile,
  validateRegister,
  validateLogin,
  validateChangePassword,
};
