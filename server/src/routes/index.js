const express = require('express');
const superAdminRoutes = require('../modules/superAdmin/superAdmin.routes');
const adminRoutes = require('../modules/admin/admin.routes');
const whatsappRoutes = require('../modules/whatsapp/whatsapp.routes');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Server is running',
    timestamp: new Date().toISOString(),
  });
});

router.use('/v1/super-admin', superAdminRoutes);
router.use('/v1/admin/whatsapp', whatsappRoutes);
router.use('/v1/admin', adminRoutes);

module.exports = router;
