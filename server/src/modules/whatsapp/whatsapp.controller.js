const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const whatsappService = require('./whatsapp.service');
const connectionService = require('./connection.service');

const verify = asyncHandler(async (req, res) => {
  const info = await whatsappService.verifyConnection(req.user._id);
  return ApiResponse.send(res, 200, 'WhatsApp connection verified', info);
});

const sendMessage = asyncHandler(async (req, res) => {
  const { to, message, replyTo } = req.body;
  const log = await whatsappService.sendNow(req.user._id, to, message, { replyTo: replyTo || null });
  return ApiResponse.send(res, 201, 'Message sent', log);
});

const sendBulk = asyncHandler(async (req, res) => {
  const { recipients, message, batchId } = req.body;
  const result = await whatsappService.enqueueBulk(req.user._id, recipients, message, { batchId });
  return ApiResponse.send(res, 202, 'Messages queued', result);
});

const getBatch = asyncHandler(async (req, res) => {
  const status = await whatsappService.getBatchStatus(req.user._id, req.params.batchId);
  return ApiResponse.send(res, 200, 'Batch status fetched', status);
});

const connection = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 200, 'WhatsApp connection', await connectionService.getConnection(req.user._id, { fresh: req.query.fresh === '1' }))
);

const subscribeWebhooks = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 200, 'Webhooks subscribed', await connectionService.subscribeWebhooks(req.user._id))
);

module.exports = { verify, sendMessage, sendBulk, getBatch, connection, subscribeWebhooks };
