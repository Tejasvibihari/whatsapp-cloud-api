const express = require('express');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { authenticateSuperAdmin } = require('../../middlewares/auth.middleware');
const auditLogService = require('./auditLog.service');

const router = express.Router();
router.use(authenticateSuperAdmin);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const logs = await auditLogService.listAuditLogs({
      action: typeof req.query.action === 'string' ? req.query.action : undefined,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      limit: req.query.limit,
    });
    return ApiResponse.send(res, 200, 'Audit logs fetched', logs);
  })
);

module.exports = router;
