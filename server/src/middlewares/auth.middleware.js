const ApiError = require('../utils/ApiError');
const { ROLES } = require('../constants/roles');
const { verifyAuthToken } = require('../utils/jwt');
const SuperAdmin = require('../modules/superAdmin/superAdmin.model');
const Admin = require('../modules/admin/admin.model');

function extractBearerToken(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.split(' ')[1];
}

function createAuthMiddleware(role, Model) {
  return async (req, res, next) => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        return next(new ApiError(401, 'Authentication token is required'));
      }

      const decoded = verifyAuthToken(token, role);
      if (decoded.role !== role) {
        return next(new ApiError(403, 'Access denied for this role'));
      }

      const user = await Model.findById(decoded.id);
      if (!user) {
        return next(new ApiError(401, 'Account no longer exists'));
      }
      if (!user.isActive) {
        return next(new ApiError(403, 'Account is deactivated'));
      }

      req.user = user;
      req.role = role;
      next();
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        return next(new ApiError(401, 'Authentication token expired'));
      }
      if (error.name === 'JsonWebTokenError') {
        return next(new ApiError(401, 'Invalid authentication token'));
      }
      next(error);
    }
  };
}

const authenticateSuperAdmin = createAuthMiddleware(
  ROLES.SUPER_ADMIN,
  SuperAdmin
);
const authenticateAdmin = createAuthMiddleware(ROLES.ADMIN, Admin);

module.exports = {
  authenticateSuperAdmin,
  authenticateAdmin,
};
