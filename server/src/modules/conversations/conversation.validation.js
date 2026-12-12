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
    if (body.headerMedia !== undefined) {
      const h = body.headerMedia;
      if (!h || !['image', 'video', 'document'].includes(h.type) || typeof h.id !== 'string' || !/^\d{5,40}$/.test(h.id)) {
        errors.push('"headerMedia" must be { type: image|video|document, id: <uploaded media id> }');
      }
    }
  } else if (body.type === 'location') {
    const lat = Number(body.latitude);
    const lng = Number(body.longitude);
    if (body.latitude === '' || !Number.isFinite(lat) || lat < -90 || lat > 90) errors.push('"latitude" must be between -90 and 90');
    if (body.longitude === '' || !Number.isFinite(lng) || lng < -180 || lng > 180) errors.push('"longitude" must be between -180 and 180');
    for (const key of ['name', 'address']) {
      if (body[key] !== undefined && (typeof body[key] !== 'string' || body[key].length > 1000)) errors.push(`"${key}" must be text`);
    }
  } else if (body.type === 'contacts') {
    if (!Array.isArray(body.contacts) || body.contacts.length === 0 || body.contacts.length > 10) {
      errors.push('"contacts" must be a list of 1-10 contacts');
    } else if (
      body.contacts.some(
        (c) => !c || typeof c.name !== 'string' || !c.name.trim() || c.name.length > 120 || typeof c.phone !== 'string' || !/^\+?[\d\s()-]{5,20}$/.test(c.phone)
      )
    ) {
      errors.push('every contact needs a name and a phone number');
    }
  } else {
    errors.push('"type" must be "text", "template", "location" or "contacts"');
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
