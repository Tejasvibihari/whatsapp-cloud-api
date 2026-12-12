const WhatsAppClient = require('./WhatsAppClient');
const WhatsAppApiError = require('./WhatsAppApiError');
const { buildMessageBody, MESSAGE_TYPES } = require('./payloads');
const { normalizeRecipient } = require('./phone');
const media = require('./media');

module.exports = {
  ...media,
  WhatsAppClient,
  WhatsAppApiError,
  buildMessageBody,
  normalizeRecipient,
  MESSAGE_TYPES,
};
