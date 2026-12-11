const { buildMessageBody, normalizeRecipient } = require('../../integrations/whatsapp');
const { MAX_BULK_RECIPIENTS } = require('./whatsapp.service');

function validateMessageSpec(spec, errors) {
  try {
    buildMessageBody(spec);
  } catch (error) {
    errors.push(error.message);
  }
}

function validateSendMessage(body) {
  const errors = [];
  if (!normalizeRecipient(body.to)) {
    errors.push('"to" must be a phone number with country code, e.g. 919876543210');
  }
  validateMessageSpec(body.message, errors);
  return errors;
}

function validateBulkMessage(body) {
  const errors = [];

  if (!Array.isArray(body.recipients) || body.recipients.length === 0) {
    errors.push('"recipients" must be a non-empty array');
  } else if (body.recipients.length > MAX_BULK_RECIPIENTS) {
    errors.push(`"recipients" can contain at most ${MAX_BULK_RECIPIENTS} entries per request`);
  }

  validateMessageSpec(body.message, errors);

  if (body.batchId !== undefined && !/^[A-Za-z0-9_-]{1,64}$/.test(String(body.batchId))) {
    errors.push('"batchId" may only contain letters, numbers, "-" and "_" (max 64)');
  }
  return errors;
}

module.exports = { validateSendMessage, validateBulkMessage };
