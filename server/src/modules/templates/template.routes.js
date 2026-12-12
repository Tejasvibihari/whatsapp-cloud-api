const express = require('express');
const { authenticateAdmin } = require('../../middlewares/auth.middleware');
const { withAccount } = require('../../middlewares/account.middleware');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { rawUpload, readUpload } = require('../../middlewares/upload.middleware');
const service = require('./template.service');

/** WhatsApp message templates, read live from Meta: /api/v1/admin/templates */
const router = express.Router();

router.use(authenticateAdmin, withAccount);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    return ApiResponse.send(res, 200, 'Templates fetched', await service.listTemplates(req.scope, { status }));
  })
);

// Header sample for an IMAGE / VIDEO / DOCUMENT template: raw file body, ?format=IMAGE&mime=image/png&filename=x.png
router.post(
  '/header-media',
  rawUpload({ limit: '101mb' }),
  asyncHandler(async (req, res) => {
    const uploaded = await service.uploadHeaderMedia(req.scope, req.query.format, readUpload(req));
    return ApiResponse.send(res, 201, 'Header sample uploaded', uploaded);
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const created = await service.createTemplate(req.scope, req.body || {});
    return ApiResponse.send(res, 201, 'Template submitted to Meta', created);
  })
);

module.exports = router;
