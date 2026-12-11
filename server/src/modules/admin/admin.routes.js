const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const { authenticateAdmin } = require('../../middlewares/auth.middleware');
const adminController = require('./admin.controller');
const {
  validateRegister,
  validateLogin,
  validateChangePassword,
} = require('./admin.validation');

const router = express.Router();

router.post('/register', validate(validateRegister), adminController.register);
router.post('/login', validate(validateLogin), adminController.login);

router.get('/me', authenticateAdmin, adminController.getMe);
router.patch(
  '/change-password',
  authenticateAdmin,
  validate(validateChangePassword),
  adminController.changePassword
);
router.get('/settings', authenticateAdmin, adminController.getSettings);
router.put('/settings', authenticateAdmin, adminController.updateSettings);

module.exports = router;
