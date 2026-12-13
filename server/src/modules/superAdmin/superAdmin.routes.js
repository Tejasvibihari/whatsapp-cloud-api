const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const { authenticateSuperAdmin } = require('../../middlewares/auth.middleware');
const superAdminController = require('./superAdmin.controller');
const {
  validateRegister,
  validateLogin,
  validateChangePassword,
  validateCreateAdmin,
  validateUpdateAdminStatus,
} = require('./superAdmin.validation');

const router = express.Router();

router.post('/register', validate(validateRegister), superAdminController.register);
router.post('/login', validate(validateLogin), superAdminController.login);

router.get('/me', authenticateSuperAdmin, superAdminController.getMe);
router.patch('/me', authenticateSuperAdmin, superAdminController.updateMe);
router.patch(
  '/change-password',
  authenticateSuperAdmin,
  validate(validateChangePassword),
  superAdminController.changePassword
);
router.get('/settings', authenticateSuperAdmin, superAdminController.getSettings);
router.put('/settings', authenticateSuperAdmin, superAdminController.updateSettings);

router.get('/admins', authenticateSuperAdmin, superAdminController.listAdmins);
router.post(
  '/admins',
  authenticateSuperAdmin,
  validate(validateCreateAdmin),
  superAdminController.createAdmin
);
router.patch(
  '/admins/:id/plan',
  authenticateSuperAdmin,
  superAdminController.assignAdminPlan
);
router.patch(
  '/admins/:id/status',
  authenticateSuperAdmin,
  validate(validateUpdateAdminStatus),
  superAdminController.updateAdminStatus
);
router.delete('/admins/:id', authenticateSuperAdmin, superAdminController.deleteAdmin);

module.exports = router;
