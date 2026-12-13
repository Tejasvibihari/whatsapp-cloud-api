const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const {
  authenticateAdmin,
  authenticateAdminAllowRestricted,
} = require('../../middlewares/auth.middleware');
const adminController = require('./admin.controller');
const {
  validateLogin,
  validateChangePassword,
  validateUpdateSettings,
} = require('./admin.validation');

const router = express.Router();

router.post('/login', validate(validateLogin), adminController.login);

router.get('/me', authenticateAdminAllowRestricted, adminController.getMe);
router.patch('/me', authenticateAdmin, adminController.updateMe);
router.patch(
  '/change-password',
  authenticateAdmin,
  validate(validateChangePassword),
  adminController.changePassword
);
router.get('/settings', authenticateAdmin, adminController.getSettings);
router.put(
  '/settings',
  authenticateAdmin,
  validate(validateUpdateSettings),
  adminController.updateSettings
);
router.get('/external-db/status', authenticateAdmin, adminController.externalDbStatus);

module.exports = router;
