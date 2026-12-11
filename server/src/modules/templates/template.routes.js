const express = require('express');
const { authenticateAdmin } = require('../../middlewares/auth.middleware');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const service = require('./template.service');

/** WhatsApp message templates, read live from Meta: /api/v1/admin/templates */
const router = express.Router();

router.use(authenticateAdmin);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    return ApiResponse.send(res, 200, 'Templates fetched', await service.listTemplates(req.user._id, { status }));
  })
);

module.exports = router;
