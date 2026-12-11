const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const { authenticateSuperAdmin } = require('../../middlewares/auth.middleware');
const superAdminController = require('./superAdmin.controller');
const {
  validateRegister,
  validateLogin,
  validateChangePassword,
} = require('./superAdmin.validation');

const router = express.Router();

router.post('/register', validate(validateRegister), superAdminController.register);
router.post('/login', validate(validateLogin), superAdminController.login);

router.get('/me', authenticateSuperAdmin, superAdminController.getMe);
router.patch(
  '/change-password',
  authenticateSuperAdmin,
  validate(validateChangePassword),
  superAdminController.changePassword
);
router.get('/settings', authenticateSuperAdmin, superAdminController.getSettings);
router.put('/settings', authenticateSuperAdmin, superAdminController.updateSettings);

module.exports = router;
