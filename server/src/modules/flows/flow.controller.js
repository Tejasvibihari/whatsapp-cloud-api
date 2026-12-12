const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const service = require('./flow.service');

const list = asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Flows fetched', await service.listFlows(req.scope)));

const templates = asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Flow templates', service.listTemplates()));

const get = asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Flow fetched', await service.getFlow(req.scope, req.params.id)));

const create = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 201, 'Flow created', await service.createFlow(req.scope, req.body || {}, req.user))
);

const update = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 200, 'Flow saved', await service.updateFlow(req.scope, req.params.id, req.body || {}, req.user))
);

const setStatus = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 200, 'Flow status updated', await service.setStatus(req.scope, req.params.id, req.body?.status, req.user))
);

const duplicate = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 201, 'Flow duplicated', await service.duplicateFlow(req.scope, req.params.id, req.user))
);

// body: { accountId?: target account (default: the selected one), move?: delete the original }
const copy = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 201, 'Flow copied', await service.copyFlow(req.scope, req.params.id, req.body || {}, req.user))
);

// body: { accountId } - a number of the selected Meta account.
const setNumber = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 200, 'Flow number changed', await service.setNumber(req.scope, req.params.id, req.body?.accountId, req.user))
);

const otherAccounts = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 200, 'Flows on your other WhatsApp accounts', await service.listOtherAccountFlows(req.scope))
);

const remove = asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Flow deleted', await service.deleteFlow(req.scope, req.params.id)));

const sessions = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 200, 'Flow sessions', await service.listSessions(req.scope, req.params.id, { limit: req.query.limit }))
);

module.exports = { list, templates, get, create, update, setStatus, duplicate, copy, setNumber, otherAccounts, remove, sessions };
