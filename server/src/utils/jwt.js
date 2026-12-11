const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { ROLES } = require('../constants/roles');

function getSecretForRole(role) {
  if (role === ROLES.SUPER_ADMIN) {
    return env.jwtSuperAdminSecret;
  }
  if (role === ROLES.ADMIN) {
    return env.jwtAdminSecret;
  }
  throw new Error(`Unsupported role for JWT: ${role}`);
}

function signAuthToken(payload, role) {
  return jwt.sign({ ...payload, role }, getSecretForRole(role), {
    expiresIn: env.jwtExpiresIn,
  });
}

function verifyAuthToken(token, role) {
  return jwt.verify(token, getSecretForRole(role));
}

module.exports = { signAuthToken, verifyAuthToken };
