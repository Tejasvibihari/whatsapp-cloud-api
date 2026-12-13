const ApiError = require('../utils/ApiError');
const { ROLES } = require('../constants/roles');
const { verifyAuthToken } = require('../utils/jwt');
const SuperAdmin = require('../modules/superAdmin/superAdmin.model');
const Admin = require('../modules/admin/admin.model');
const { computeAdminAccess } = require('../modules/admin/adminAccess');

function extractBearerToken(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.split(' ')[1];
}

function createAuthMiddleware(role, Model, { enforcePlan = false } = {}) {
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

      const query =
        role === ROLES.ADMIN
          ? Model.findById(decoded.id).populate('plan')
          : Model.findById(decoded.id);
      const user = await query;

      if (!user) {
        return next(new ApiError(401, 'Account no longer exists'));
      }

      if (role === ROLES.SUPER_ADMIN && !user.isActive) {
        return next(new ApiError(403, 'Account is deactivated'));
      }

      if (role === ROLES.ADMIN && enforcePlan) {
        const access = computeAdminAccess(user);
        if (access.isRestricted) {
          return next(new ApiError(403, access.reason));
        }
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
const authenticateAdmin = createAuthMiddleware(ROLES.ADMIN, Admin, {
  enforcePlan: true,
});
const authenticateAdminAllowRestricted = createAuthMiddleware(
  ROLES.ADMIN,
  Admin,
  { enforcePlan: false }
);

module.exports = {
  authenticateSuperAdmin,
  authenticateAdmin,
  authenticateAdminAllowRestricted,
};
