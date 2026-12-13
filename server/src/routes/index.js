const express = require('express');
const superAdminRoutes = require('../modules/superAdmin/superAdmin.routes');
const adminRoutes = require('../modules/admin/admin.routes');
const whatsappRoutes = require('../modules/whatsapp/whatsapp.routes');
const conversationRoutes = require('../modules/conversations/conversation.routes');
const flowRoutes = require('../modules/flows/flow.routes');
const companyRoutes = require('../modules/company/company.routes');
const campaignRoutes = require('../modules/campaigns/campaign.routes');
const templateRoutes = require('../modules/templates/template.routes');
const leadRoutes = require('../modules/leads/lead.routes');
const dashboardRoutes = require('../modules/dashboard/dashboard.routes');
const accountRoutes = require('../modules/accounts/account.routes');
const planRoutes = require('../modules/plans/plan.routes');
const auditLogRoutes = require('../modules/auditLogs/auditLog.routes');
const whatsappWebhookRoutes = require('../modules/webhooks/whatsappWebhook.routes');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Server is running',
    timestamp: new Date().toISOString(),
  });
});

router.use('/v1/super-admin/overview', dashboardRoutes.superRouter);
router.use('/v1/super-admin/plans', planRoutes.superRouter);
router.use('/v1/super-admin/audit-logs', auditLogRoutes);
router.use('/v1/super-admin', superAdminRoutes);
router.use('/v1/plans', planRoutes.publicRouter);
router.use('/v1/webhooks/whatsapp', whatsappWebhookRoutes);
router.use('/v1/admin/meta-accounts', accountRoutes);
router.use('/v1/admin/whatsapp', whatsappRoutes);
router.use('/v1/admin/conversations', conversationRoutes);
router.use('/v1/admin/flows', flowRoutes);
router.use('/v1/admin/company', companyRoutes);
router.use('/v1/admin/campaigns', campaignRoutes);
router.use('/v1/admin/templates', templateRoutes);
router.use('/v1/admin/leads', leadRoutes);
router.use('/v1/admin/dashboard', dashboardRoutes.adminRouter);
router.use('/v1/admin', adminRoutes);

module.exports = router;
