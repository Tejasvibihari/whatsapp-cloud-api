const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { subscribe } = require('../../realtime/inboxEvents');
const { readUpload } = require('../../middlewares/upload.middleware');
const service = require('./conversation.service');

const list = asyncHandler(async (req, res) => {
  const { search, before, limit } = req.query;
  const data = await service.listConversations(req.scope, { search, before, limit });
  return ApiResponse.send(res, 200, 'Conversations fetched', data);
});

const start = asyncHandler(async (req, res) => {
  const conversation = await service.startConversation(req.scope, req.body);
  return ApiResponse.send(res, 201, 'Conversation ready', conversation);
});

const get = asyncHandler(async (req, res) => {
  const conversation = await service.getConversation(req.scope, req.params.id);
  return ApiResponse.send(res, 200, 'Conversation fetched', conversation);
});

const messages = asyncHandler(async (req, res) => {
  const { before, limit } = req.query;
  const data = await service.listMessages(req.scope, req.params.id, { before, limit });
  return ApiResponse.send(res, 200, 'Messages fetched', data);
});

const send = asyncHandler(async (req, res) => {
  const message = await service.sendMessage(req.scope, req.params.id, req.body);
  return ApiResponse.send(res, 201, 'Message sent', message);
});

// Raw file body, ?kind=image|video|audio|document&mime=..&filename=..&caption=..&clientRef=..
const sendMedia = asyncHandler(async (req, res) => {
  const { kind, caption, clientRef } = req.query;
  const message = await service.sendMedia(req.scope, req.params.id, { kind, caption, clientRef }, readUpload(req));
  return ApiResponse.send(res, 201, 'Message sent', message);
});

const uploadMedia = asyncHandler(async (req, res) => {
  const data = await service.uploadMedia(req.scope, req.query.kind, readUpload(req));
  return ApiResponse.send(res, 201, 'Media uploaded', data);
});

const markRead = asyncHandler(async (req, res) => {
  const data = await service.markRead(req.scope, req.params.id);
  return ApiResponse.send(res, 200, 'Conversation marked as read', data);
});

const templates = asyncHandler(async (req, res) => {
  const data = await service.listTemplates(req.scope);
  return ApiResponse.send(res, 200, 'Templates fetched', data);
});

const media = asyncHandler(async (req, res) => {
  await service.streamMedia(req.scope, req.params.mediaId, res);
});

const stream = (req, res) => subscribe(req.scope, req, res);

const resumeBot = asyncHandler(async (req, res) => {
  const conversation = await service.resumeBot(req.scope, req.params.id);
  return ApiResponse.send(res, 200, 'Chatbot resumed', conversation);
});

module.exports = {
  resumeBot, list, start, get, messages, send, sendMedia, uploadMedia, markRead, templates, media, stream };
