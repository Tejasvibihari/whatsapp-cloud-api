const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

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

module.exports = {
  validateRegister,
  validateLogin,
  validateChangePassword,
};
