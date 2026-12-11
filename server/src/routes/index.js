const express = require('express');
const superAdminRoutes = require('../modules/superAdmin/superAdmin.routes');
const adminRoutes = require('../modules/admin/admin.routes');
const whatsappRoutes = require('../modules/whatsapp/whatsapp.routes');
const conversationRoutes = require('../modules/conversations/conversation.routes');
const flowRoutes = require('../modules/flows/flow.routes');
const companyRoutes = require('../modules/company/company.routes');
const whatsappWebhookRoutes = require('../modules/webhooks/whatsappWebhook.routes');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Server is running',
    timestamp: new Date().toISOString(),
  });
});

router.use('/v1/super-admin', superAdminRoutes);
router.use('/v1/webhooks/whatsapp', whatsappWebhookRoutes);
router.use('/v1/admin/whatsapp', whatsappRoutes);
router.use('/v1/admin/conversations', conversationRoutes);
router.use('/v1/admin/flows', flowRoutes);
router.use('/v1/admin/company', companyRoutes);
router.use('/v1/admin', adminRoutes);

module.exports = router;
