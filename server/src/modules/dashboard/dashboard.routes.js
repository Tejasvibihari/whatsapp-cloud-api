const express = require('express');
const { authenticateAdmin, authenticateSuperAdmin } = require('../../middlewares/auth.middleware');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { withAccount } = require('../../middlewares/account.middleware');
const service = require('./dashboard.service');

/** Admin: their own numbers. Mounted at /api/v1/admin/dashboard */
const adminRouter = express.Router();
adminRouter.get('/', authenticateAdmin, withAccount, asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Dashboard', await service.overview(req.scope))));

/** Super admin: the whole platform. Mounted at /api/v1/super-admin/overview */
const superRouter = express.Router();
superRouter.get('/', authenticateSuperAdmin, asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Platform overview', await service.overview(null))));

module.exports = { adminRouter, superRouter };
