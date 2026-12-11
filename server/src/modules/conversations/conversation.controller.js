const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { subscribe } = require('../../realtime/inboxEvents');
const service = require('./conversation.service');

const list = asyncHandler(async (req, res) => {
  const { search, before, limit } = req.query;
  const data = await service.listConversations(req.user._id, { search, before, limit });
  return ApiResponse.send(res, 200, 'Conversations fetched', data);
});

const start = asyncHandler(async (req, res) => {
  const conversation = await service.startConversation(req.user._id, req.body);
  return ApiResponse.send(res, 201, 'Conversation ready', conversation);
});

const get = asyncHandler(async (req, res) => {
  const conversation = await service.getConversation(req.user._id, req.params.id);
  return ApiResponse.send(res, 200, 'Conversation fetched', conversation);
});

const messages = asyncHandler(async (req, res) => {
  const { before, limit } = req.query;
  const data = await service.listMessages(req.user._id, req.params.id, { before, limit });
  return ApiResponse.send(res, 200, 'Messages fetched', data);
});

const send = asyncHandler(async (req, res) => {
  const message = await service.sendMessage(req.user._id, req.params.id, req.body);
  return ApiResponse.send(res, 201, 'Message sent', message);
});

const markRead = asyncHandler(async (req, res) => {
  const data = await service.markRead(req.user._id, req.params.id);
  return ApiResponse.send(res, 200, 'Conversation marked as read', data);
});

const templates = asyncHandler(async (req, res) => {
  const data = await service.listTemplates(req.user._id);
  return ApiResponse.send(res, 200, 'Templates fetched', data);
});

const media = asyncHandler(async (req, res) => {
  await service.streamMedia(req.user._id, req.params.mediaId, res);
});

const stream = (req, res) => subscribe(req.user._id, req, res);

const resumeBot = asyncHandler(async (req, res) => {
  const conversation = await service.resumeBot(req.user._id, req.params.id);
  return ApiResponse.send(res, 200, 'Chatbot resumed', conversation);
});

module.exports = {
  resumeBot, list, start, get, messages, send, markRead, templates, media, stream };
