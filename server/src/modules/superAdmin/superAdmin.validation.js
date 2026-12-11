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
  if (!body.password || typeof body.password !== 'string' || body.password.length < 6) {
    errors.push('Password is required and must be at least 6 characters');
  }
  if (!body.signupPin || typeof body.signupPin !== 'string' || !body.signupPin.trim()) {
    errors.push('Signup PIN is required');
  }
  return errors;
}

function validateLogin(body) {
  const errors = [];
  if (!body.email || !EMAIL_REGEX.test(String(body.email).trim())) {
    errors.push('Valid email is required');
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

function validateCreateAdmin(body) {
  const errors = [];
  if (!body.name || typeof body.name !== 'string' || body.name.trim().length < 2) {
    errors.push('Name is required and must be at least 2 characters');
  }

  const rawIdentifier = body.identifier ? String(body.identifier).trim() : '';
  const hasEmail = Boolean(body.email && String(body.email).trim());
  const hasMobile = Boolean(body.mobileNumber && String(body.mobileNumber).trim());

  if (!rawIdentifier && !hasEmail && !hasMobile) {
    errors.push('Either email or mobileNumber (or identifier) is required');
  } else {
    if (hasEmail && !EMAIL_REGEX.test(String(body.email).trim())) {
      errors.push('Valid email is required');
    }
    if (hasMobile && !MOBILE_REGEX.test(normalizeMobile(body.mobileNumber))) {
      errors.push('Valid mobileNumber (7-15 digits, optional +) is required');
    }
    if (rawIdentifier) {
      const isEmail = rawIdentifier.includes('@');
      if (isEmail && !EMAIL_REGEX.test(rawIdentifier)) {
        errors.push('Valid email is required');
      } else if (!isEmail && !MOBILE_REGEX.test(normalizeMobile(rawIdentifier))) {
        errors.push('Valid mobile number (7-15 digits, optional +) is required');
      }
    }
  }

  if (!body.password || typeof body.password !== 'string' || body.password.length < 6) {
    errors.push('Password is required and must be at least 6 characters');
  }

  return errors;
}

function validateUpdateAdminStatus(body) {
  const errors = [];
  const validStatuses = ['active', 'suspended'];
  const hasStatus = body.status !== undefined;
  const hasIsActive = body.isActive !== undefined;

  if (!hasStatus && !hasIsActive) {
    errors.push('status ("active" | "suspended") or isActive (boolean) is required');
  } else if (hasStatus && !validStatuses.includes(body.status)) {
    errors.push('status must be "active" or "suspended"');
  } else if (hasIsActive && typeof body.isActive !== 'boolean') {
    errors.push('isActive must be a boolean');
  }

  return errors;
}

module.exports = {
  validateRegister,
  validateLogin,
  validateChangePassword,
  validateCreateAdmin,
  validateUpdateAdminStatus,
};
