const ApiError = require('../../utils/ApiError');
const { getMeta, clientForMeta } = require('../whatsapp/whatsapp.credentials');

/** Templates live on the Messaging Account of the selected Meta account. */
async function accountWithWaba(scope, action) {
  const meta = await getMeta(scope);
  if (!meta.wabaId) {
    throw new ApiError(400, `Add the Messaging Account ID of "${meta.name}" in Settings → WhatsApp accounts to ${action}.`);
  }
  return { meta, wabaId: meta.wabaId, client: clientForMeta(meta) };
}
const { toHttpError } = require('../whatsapp/whatsapp.service');
const env = require('../../config/env');
const { WhatsAppApiError, assertTemplateHeaderFile } = require('../../integrations/whatsapp');

const UNSUPPORTED_BUTTONS = new Set(['COPY_CODE', 'OTP', 'FLOW', 'CATALOG', 'MPM', 'SPM']);

// Meta status -> what the dashboard shows.
const STATUS = {
  APPROVED: 'approved',
  PENDING: 'pending',
  IN_APPEAL: 'pending',
  PENDING_DELETION: 'disabled',
  REJECTED: 'rejected',
  PAUSED: 'paused',
  DISABLED: 'disabled',
  LIMIT_EXCEEDED: 'disabled',
};

const part = (t, type) => (t.components || []).find((c) => c.type === type);

const MEDIA_HEADERS = new Set(['IMAGE', 'VIDEO', 'DOCUMENT']);

/**
 * Why this dashboard cannot send the template yet, or null when it can.
 * Supported: text (or no) header without variables, body with {{1}}..{{n}},
 * quick-reply / phone / static URL buttons. With `allowMediaHeader` (the inbox,
 * where a file is picked per send) image / video / document headers are fine too.
 */
function unsupportedReason(t, { allowMediaHeader = false } = {}) {
  const category = String(t.category || '').toLowerCase();
  if (category === 'authentication') return 'Authentication (OTP) templates are sent by your app, not from here.';
  const header = part(t, 'HEADER');
  const body = part(t, 'BODY');
  const buttons = part(t, 'BUTTONS')?.buttons || [];
  const other = (t.components || []).find((c) => !['HEADER', 'BODY', 'FOOTER', 'BUTTONS'].includes(c.type));
  if (other) return `${String(other.type).toLowerCase()} templates are not supported yet.`;
  if (!body?.text) return 'The template has no body text.';
  if (/\{\{\s*[a-z_]/i.test(body.text)) return 'Named variables are not supported yet. Use {{1}}, {{2}}… instead.';
  if (header && header.format && header.format !== 'TEXT') {
    if (!(allowMediaHeader && MEDIA_HEADERS.has(header.format))) {
      return MEDIA_HEADERS.has(header.format)
        ? `${header.format.toLowerCase()} headers can be sent from the inbox, not from broadcasts yet.`
        : `${header.format.toLowerCase()} headers are not supported yet.`;
    }
  }
  if (header && /\{\{/.test(header.text || '')) return 'Header variables are not supported yet.';
  if (buttons.some((b) => UNSUPPORTED_BUTTONS.has(b.type))) return 'This button type is not supported yet.';
  if (buttons.some((b) => b.type === 'URL' && /\{\{/.test(b.url || ''))) return 'Buttons with a dynamic URL are not supported yet.';
  return null;
}

/** A Meta template as the dashboard shows it. */
function toTemplateDTO(t) {
  const header = part(t, 'HEADER');
  const body = part(t, 'BODY');
  const footer = part(t, 'FOOTER');
  const buttons = part(t, 'BUTTONS')?.buttons || [];
  const text = body?.text || '';
  const varCount = new Set(text.match(/\{\{\d+\}\}/g) || []).size;
  const sample = body?.example?.body_text?.[0] || [];
  const status = STATUS[t.status] || String(t.status || '').toLowerCase() || 'pending';
  const reason = unsupportedReason(t);
  const headerFormat = header ? header.format || 'TEXT' : null;

  return {
    id: `${t.name}:${t.language}`,
    metaId: t.id || null,
    name: t.name,
    language: t.language,
    category: String(t.category || '').toLowerCase(),
    status,
    header: header?.format === 'TEXT' || !header?.format ? header?.text || null : `[${header.format.toLowerCase()}]`,
    headerFormat,
    // Meta keeps the sample file it reviewed; good enough for a preview.
    headerSampleUrl: MEDIA_HEADERS.has(headerFormat) ? header?.example?.header_handle?.[0] || header?.example?.header_url?.[0] || null : null,
    body: text,
    footer: footer?.text || null,
    buttons: buttons.map((b) => b.text).filter(Boolean),
    variableCount: varCount,
    sample: Array.from({ length: varCount }, (_, i) => String(sample[i] ?? '')),
    rejectionReason: t.rejected_reason && t.rejected_reason !== 'NONE' ? humanize(t.rejected_reason) : null,
    sendable: status === 'approved' && !reason,
    // The inbox can also send image / video / document header templates.
    chatSendable: status === 'approved' && !unsupportedReason(t, { allowMediaHeader: true }),
    unsupportedReason: reason,
  };
}

const humanize = (code) => String(code).toLowerCase().replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** Raw templates from Meta for this admin's WhatsApp Business Account. */
async function fetchRaw(scope) {
  const { wabaId, client } = await accountWithWaba(scope, 'load templates');
  try {
    return await client.listTemplates(wabaId);
  } catch (error) {
    throw toHttpError(error);
  }
}

/** All templates on the account, newest name first. `status` filters (approved, pending...). */
async function listTemplates(scope, { status } = {}) {
  const rows = (await fetchRaw(scope)).map(toTemplateDTO);
  return rows.filter((t) => !status || t.status === status).sort((a, b) => a.name.localeCompare(b.name) || a.language.localeCompare(b.language));
}

/** The approved, sendable template with this name and language (checked live against Meta). */
async function findSendable(scope, name, language) {
  const all = await listTemplates(scope);
  const t = all.find((x) => x.name === name && x.language === language);
  if (!t) throw new ApiError(422, `Template ${name} (${language}) was not found on your WhatsApp account.`);
  if (t.status !== 'approved') throw new ApiError(422, `Template ${name} is ${t.status}, only approved templates can be sent.`);
  if (!t.sendable) throw new ApiError(422, `Template ${name} can't be sent from here: ${t.unsupportedReason}`);
  return t;
}

const ALLOWED_CATEGORIES = new Set(['UTILITY', 'MARKETING', 'AUTHENTICATION']);
const NAME_REGEX = /^[a-z0-9_]{1,512}$/;

function buildCreatePayload(input) {
  const name = String(input.name || '')
    .trim()
    .toLowerCase();
  if (!NAME_REGEX.test(name)) {
    throw new ApiError(
      400,
      'Template name must contain only lowercase letters, numbers, and underscores.'
    );
  }

  const category = String(input.category || '').trim().toUpperCase();
  if (!ALLOWED_CATEGORIES.has(category)) {
    throw new ApiError(
      400,
      'Category must be UTILITY, MARKETING, or AUTHENTICATION.'
    );
  }

  const language = String(input.language || 'en_US').trim() || 'en_US';
  const components = [];

  if (category === 'AUTHENTICATION') {
    components.push({
      type: 'BODY',
      add_security_recommendation:
        input.addSecurityRecommendation !== undefined
          ? Boolean(input.addSecurityRecommendation)
          : true,
    });

    if (input.codeExpirationMinutes !== undefined && input.codeExpirationMinutes !== '') {
      const mins = Number(input.codeExpirationMinutes);
      if (!Number.isInteger(mins) || mins < 1 || mins > 90) {
        throw new ApiError(
          400,
          'Code expiration minutes must be an integer between 1 and 90.'
        );
      }
      components.push({
        type: 'FOOTER',
        code_expiration_minutes: mins,
      });
    }

    const otpButtonText = String(input.otpButtonText || 'Copy code').trim();
    components.push({
      type: 'BUTTONS',
      buttons: [
        {
          type: 'OTP',
          otp_type: 'COPY_CODE',
          text: otpButtonText.slice(0, 25) || 'Copy code',
        },
      ],
    });

    return { name, language, category, components };
  }

  // UTILITY or MARKETING
  const headerText = String(input.header || '').trim();
  const headerFormat = String(input.headerFormat || (headerText ? 'TEXT' : 'NONE')).trim().toUpperCase();
  if (headerFormat === 'TEXT') {
    if (!headerText) throw new ApiError(400, 'Enter the header text, or choose no header.');
    if (headerText.length > 60) {
      throw new ApiError(400, 'Header text cannot exceed 60 characters.');
    }
    if (/\{\{/.test(headerText)) throw new ApiError(400, 'Header variables are not supported yet.');
    components.push({
      type: 'HEADER',
      format: 'TEXT',
      text: headerText,
    });
  } else if (MEDIA_HEADERS.has(headerFormat)) {
    const handle = String(input.headerHandle || '').trim();
    if (!handle) {
      throw new ApiError(400, `Upload a sample ${headerFormat.toLowerCase()} for the header.`);
    }
    components.push({
      type: 'HEADER',
      format: headerFormat,
      example: { header_handle: [handle] },
    });
  } else if (headerFormat !== 'NONE') {
    throw new ApiError(400, 'Header must be none, TEXT, IMAGE, VIDEO or DOCUMENT.');
  }

  const bodyText = String(input.body || '').trim();
  if (!bodyText) {
    throw new ApiError(400, 'Body text is required.');
  }
  if (bodyText.length > 1024) {
    throw new ApiError(400, 'Body text cannot exceed 1024 characters.');
  }

  const placeholders = [...new Set(bodyText.match(/\{\{\d+\}\}/g) || [])];
  const bodyComponent = { type: 'BODY', text: bodyText };

  if (placeholders.length > 0) {
    const samples = Array.isArray(input.sample) ? input.sample : [];
    const filled = Array.from({ length: placeholders.length }, (_, i) =>
      String(samples[i] ?? '').trim()
    );
    if (filled.some((v) => !v)) {
      throw new ApiError(
        400,
        'Provide a sample value for every {{n}} placeholder in the body text.'
      );
    }
    bodyComponent.example = { body_text: [filled] };
  }
  components.push(bodyComponent);

  const footerText = String(input.footer || '').trim();
  if (footerText) {
    if (footerText.length > 60) {
      throw new ApiError(400, 'Footer text cannot exceed 60 characters.');
    }
    components.push({ type: 'FOOTER', text: footerText });
  }

  if (Array.isArray(input.buttons) && input.buttons.length > 0) {
    if (input.buttons.length > 3) {
      throw new ApiError(400, 'At most 3 buttons are allowed per template.');
    }
    const formattedButtons = input.buttons.map((b) => {
      const type = String(b.type || 'QUICK_REPLY').toUpperCase();
      const text = String(b.text || '').trim();
      if (!text) throw new ApiError(400, 'Every button must have label text.');
      if (type === 'URL') {
        const url = String(b.url || '').trim();
        if (!/^https?:\/\//i.test(url)) {
          throw new ApiError(400, 'URL buttons must start with http:// or https://');
        }
        return { type: 'URL', text: text.slice(0, 25), url };
      }
      if (type === 'PHONE_NUMBER') {
        const phone = String(b.phone_number || b.phoneNumber || '').trim();
        if (!phone) throw new ApiError(400, 'Phone number button requires a phone number.');
        return { type: 'PHONE_NUMBER', text: text.slice(0, 25), phone_number: phone };
      }
      return { type: 'QUICK_REPLY', text: text.slice(0, 25) };
    });
    components.push({ type: 'BUTTONS', buttons: formattedButtons });
  }

  return { name, language, category, components };
}

/** Submits a new template to Meta for this admin's WhatsApp Business Account. */
async function createTemplate(scope, input) {
  const { wabaId, client } = await accountWithWaba(scope, 'create templates');

  const payload = buildCreatePayload(input);
  try {
    const result = await client.createTemplate(wabaId, payload);
    return {
      metaId: result?.id || null,
      name: payload.name,
      language: payload.language,
      category: payload.category.toLowerCase(),
      status: STATUS[result?.status] || String(result?.status || 'pending').toLowerCase(),
    };
  } catch (error) {
    throw toHttpError(error);
  }
}

/**
 * Uploads a header sample (image / video / PDF) to Meta and returns the handle
 * that goes into the template's `example.header_handle` when it is created.
 */
async function uploadHeaderMedia(scope, format, file) {
  const headerFormat = String(format || '').toUpperCase();
  assertTemplateHeaderFile(headerFormat, file);

  const meta = await getMeta(scope);
  const client = clientForMeta(meta);
  const appId = meta.appId || env.whatsapp.appId || undefined;
  try {
    const handle = await client.uploadTemplateMedia({ ...file, appId });
    return { handle, format: headerFormat, filename: file.filename, mimeType: file.mimeType, size: file.buffer.length };
  } catch (error) {
    if (error instanceof WhatsAppApiError && !error.isAuthError && error.status < 500) {
      throw new ApiError(
        422,
        `Meta refused the header upload: ${error.message}. Check the Meta App ID of "${meta.name}" in Settings → WhatsApp accounts.`
      );
    }
    throw toHttpError(error);
  }
}

module.exports = {
  uploadHeaderMedia,
  toTemplateDTO,
  unsupportedReason,
  buildCreatePayload,
  listTemplates,
  findSendable,
  createTemplate,
};
