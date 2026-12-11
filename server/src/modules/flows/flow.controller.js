const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const service = require('./flow.service');

const list = asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Flows fetched', await service.listFlows(req.user._id)));

const templates = asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Flow templates', service.listTemplates()));

const get = asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Flow fetched', await service.getFlow(req.user._id, req.params.id)));

const create = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 201, 'Flow created', await service.createFlow(req.user._id, req.body || {}, req.user))
);

const update = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 200, 'Flow saved', await service.updateFlow(req.user._id, req.params.id, req.body || {}, req.user))
);

const setStatus = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 200, 'Flow status updated', await service.setStatus(req.user._id, req.params.id, req.body?.status, req.user))
);

const duplicate = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 201, 'Flow duplicated', await service.duplicateFlow(req.user._id, req.params.id, req.user))
);

const remove = asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Flow deleted', await service.deleteFlow(req.user._id, req.params.id)));

const sessions = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 200, 'Flow sessions', await service.listSessions(req.user._id, req.params.id, { limit: req.query.limit }))
);

module.exports = { list, templates, get, create, update, setStatus, duplicate, remove, sessions };
