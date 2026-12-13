const express = require('express');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { authenticateSuperAdmin } = require('../../middlewares/auth.middleware');
const planService = require('./plan.service');

const publicRouter = express.Router();
publicRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const plans = await planService.listPublicPlans();
    return ApiResponse.send(res, 200, 'Plans fetched', plans);
  })
);

const superRouter = express.Router();
superRouter.use(authenticateSuperAdmin);

superRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const plans = await planService.listAllPlans();
    return ApiResponse.send(res, 200, 'All plans fetched', plans);
  })
);

superRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const plan = await planService.createPlan(req.user._id, req.body || {});
    return ApiResponse.send(res, 201, 'Plan created', plan);
  })
);

superRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const plan = await planService.updatePlan(req.params.id, req.body || {});
    return ApiResponse.send(res, 200, 'Plan updated', plan);
  })
);

superRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    await planService.deletePlan(req.params.id);
    return ApiResponse.send(res, 200, 'Plan deleted');
  })
);

module.exports = { publicRouter, superRouter };
