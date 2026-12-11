const { normalizeRecipient } = require('../../integrations/whatsapp');

const MAX_TEXT = 4096;

function validateSendMessage(body) {
  const errors = [];

  if (body.type === 'text') {
    if (typeof body.body !== 'string' || !body.body.trim()) errors.push('"body" is required');
    else if (body.body.length > MAX_TEXT) errors.push(`"body" cannot exceed ${MAX_TEXT} characters`);
  } else if (body.type === 'template') {
    if (typeof body.name !== 'string' || !/^[a-z0-9_]{1,512}$/.test(body.name)) {
      errors.push('"name" must be a template name');
    }
    if (body.language !== undefined && (typeof body.language !== 'string' || !/^[a-z]{2,3}(_[A-Za-z]{2,4})?$/.test(body.language))) {
      errors.push('"language" must be a code such as en_US');
    }
    if (body.variables !== undefined) {
      if (!Array.isArray(body.variables) || body.variables.length > 20) {
        errors.push('"variables" must be an array (max 20)');
      } else if (body.variables.some((v) => typeof v !== 'string' || !v.trim() || v.length > 1024)) {
        errors.push('every template variable needs a value (max 1024 characters)');
      }
    }
    if (body.preview !== undefined && (typeof body.preview !== 'string' || body.preview.length > MAX_TEXT)) {
      errors.push('"preview" must be text');
    }
  } else {
    errors.push('"type" must be "text" or "template"');
  }

  if (body.clientRef !== undefined && (typeof body.clientRef !== 'string' || body.clientRef.length > 64)) {
    errors.push('"clientRef" must be a short string');
  }
  return errors;
}

function validateStartConversation(body) {
  const errors = [];
  if (!normalizeRecipient(body.phone)) {
    errors.push('"phone" must be a WhatsApp number with country code, e.g. 919876543210');
  }
  if (body.name !== undefined && (typeof body.name !== 'string' || body.name.length > 120)) {
    errors.push('"name" must be up to 120 characters');
  }
  return errors;
}

module.exports = { validateSendMessage, validateStartConversation };
