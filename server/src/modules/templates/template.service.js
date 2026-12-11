const ApiError = require('../../utils/ApiError');
const AdminSettings = require('../admin/adminSettings.model');
const { getClientForAdmin } = require('../whatsapp/whatsapp.credentials');
const { toHttpError } = require('../whatsapp/whatsapp.service');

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

/**
 * Why this dashboard cannot send the template yet, or null when it can.
 * Supported: text (or no) header without variables, body with {{1}}..{{n}},
 * quick-reply / phone / static URL buttons.
 */
function unsupportedReason(t) {
  const category = String(t.category || '').toLowerCase();
  if (category === 'authentication') return 'Authentication (OTP) templates are sent by your app, not from here.';
  const header = part(t, 'HEADER');
  const body = part(t, 'BODY');
  const buttons = part(t, 'BUTTONS')?.buttons || [];
  const other = (t.components || []).find((c) => !['HEADER', 'BODY', 'FOOTER', 'BUTTONS'].includes(c.type));
  if (other) return `${String(other.type).toLowerCase()} templates are not supported yet.`;
  if (!body?.text) return 'The template has no body text.';
  if (/\{\{\s*[a-z_]/i.test(body.text)) return 'Named variables are not supported yet. Use {{1}}, {{2}}… instead.';
  if (header && header.format && header.format !== 'TEXT') return `${header.format.toLowerCase()} headers are not supported yet.`;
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

  return {
    id: `${t.name}:${t.language}`,
    metaId: t.id || null,
    name: t.name,
    language: t.language,
    category: String(t.category || '').toLowerCase(),
    status,
    header: header?.format === 'TEXT' || !header?.format ? header?.text || null : `[${header.format.toLowerCase()}]`,
    body: text,
    footer: footer?.text || null,
    buttons: buttons.map((b) => b.text).filter(Boolean),
    variableCount: varCount,
    sample: Array.from({ length: varCount }, (_, i) => String(sample[i] ?? '')),
    rejectionReason: t.rejected_reason && t.rejected_reason !== 'NONE' ? humanize(t.rejected_reason) : null,
    sendable: status === 'approved' && !reason,
    unsupportedReason: reason,
  };
}

const humanize = (code) => String(code).toLowerCase().replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** Raw templates from Meta for this admin's WhatsApp Business Account. */
async function fetchRaw(adminId) {
  const settings = await AdminSettings.findOne({ admin: adminId }).select('whatsappBusinessAccountId').lean();
  const wabaId = settings?.whatsappBusinessAccountId;
  if (!wabaId) throw new ApiError(400, 'Add your WhatsApp Business Account ID in Settings to load templates.');

  const client = await getClientForAdmin(adminId);
  try {
    return await client.listTemplates(wabaId);
  } catch (error) {
    throw toHttpError(error);
  }
}

/** All templates on the account, newest name first. `status` filters (approved, pending...). */
async function listTemplates(adminId, { status } = {}) {
  const rows = (await fetchRaw(adminId)).map(toTemplateDTO);
  return rows.filter((t) => !status || t.status === status).sort((a, b) => a.name.localeCompare(b.name) || a.language.localeCompare(b.language));
}

/** The approved, sendable template with this name and language (checked live against Meta). */
async function findSendable(adminId, name, language) {
  const all = await listTemplates(adminId);
  const t = all.find((x) => x.name === name && x.language === language);
  if (!t) throw new ApiError(422, `Template ${name} (${language}) was not found on your WhatsApp account.`);
  if (t.status !== 'approved') throw new ApiError(422, `Template ${name} is ${t.status}, only approved templates can be sent.`);
  if (!t.sendable) throw new ApiError(422, `Template ${name} can't be sent from here: ${t.unsupportedReason}`);
  return t;
}

module.exports = { toTemplateDTO, unsupportedReason, listTemplates, findSendable };
