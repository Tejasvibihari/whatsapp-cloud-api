const express = require('express');
const { authenticateAdmin } = require('../../middlewares/auth.middleware');
const { withAccount } = require('../../middlewares/account.middleware');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { withNumber } = require('../accounts/scope');
const service = require('./campaign.service');

/** Broadcast campaigns: /api/v1/admin/campaigns */
const router = express.Router();

router.use(authenticateAdmin, withAccount);

const admin = (req) => req.scope;

router.get('/', asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Campaigns fetched', await service.listCampaigns(admin(req)))));
router.get('/audiences/contacts', asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Contact audiences', await service.contactAudiences(withNumber(req.scope, req.query.from) || req.scope))));
router.post('/', asyncHandler(async (req, res) => ApiResponse.send(res, 201, 'Campaign created', await service.createCampaign(admin(req), req.body || {}, req.user))));
router.get('/:id', asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Campaign fetched', await service.getCampaign(admin(req), req.params.id))));
router.post('/:id/cancel', asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Schedule cancelled', await service.cancelCampaign(admin(req), req.params.id))));
router.post('/:id/send', asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Campaign sending', await service.sendDraft(admin(req), req.params.id))));
router.delete('/:id', asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Campaign deleted', await service.deleteCampaign(admin(req), req.params.id))));

module.exports = router;
