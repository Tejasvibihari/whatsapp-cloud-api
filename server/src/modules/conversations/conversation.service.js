const { Readable } = require('stream');
const mongoose = require('mongoose');
const ApiError = require('../../utils/ApiError');
const { WhatsAppApiError, buildMessageBody, normalizeRecipient } = require('../../integrations/whatsapp');
const AdminSettings = require('../admin/adminSettings.model');
const WhatsAppMessage = require('../whatsapp/whatsappMessage.model');
const { getClientForAdmin } = require('../whatsapp/whatsapp.credentials');
const { toHttpError, errorFields } = require('../whatsapp/whatsapp.service');
const { publish } = require('../../realtime/inboxEvents');
const Conversation = require('./conversation.model');
const { WINDOW_MS, toConversationDTO, toMessageDTO, lastMessageFields } = require('./conversation.presenter');

const DEFAULT_LIST_LIMIT = 30;
const DEFAULT_MESSAGE_LIMIT = 40;
const MAX_LIMIT = 100;

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function clampLimit(value, fallback) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, MAX_LIMIT) : fallback;
}

function assertObjectId(id, what) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, `${what} not found`);
}

async function findOwned(adminId, conversationId) {
  assertObjectId(conversationId, 'Conversation');
  const conversation = await Conversation.findOne({ _id: conversationId, admin: adminId });
  if (!conversation) throw new ApiError(404, 'Conversation not found');
  return conversation;
}

/** Every message with this customer, in either direction (chat, broadcasts, API sends). */
function threadQuery(adminId, waId) {
  return {
    admin: adminId,
    $or: [
      { direction: 'in', from: waId },
      { direction: { $ne: 'in' }, to: waId },
    ],
  };
}

/* -------------------------------------------------------------------- list */

/**
 * Inbox, newest activity first. Paged with `before` = lastMessageAt of the
 * last item already shown.
 */
async function listConversations(adminId, { search, before, limit } = {}) {
  const pageSize = clampLimit(limit, DEFAULT_LIST_LIMIT);
  const query = { admin: adminId };

  const term = typeof search === 'string' ? search.trim().slice(0, 64) : '';
  if (term) {
    const digits = term.replace(/\D/g, '');
    query.$or = [
      { name: { $regex: escapeRegex(term), $options: 'i' } },
      ...(digits.length >= 3 ? [{ waId: { $regex: escapeRegex(digits) } }] : []),
    ];
  }
  if (before) {
    const date = new Date(before);
    if (!Number.isNaN(date.getTime())) query.lastMessageAt = { $lt: date };
  }

  const rows = await Conversation.find(query).sort({ lastMessageAt: -1, _id: -1 }).limit(pageSize + 1).lean();
  const hasMore = rows.length > pageSize;
  const items = rows.slice(0, pageSize).map(toConversationDTO);
  const unreadTotal = term || before ? undefined : await countUnread(adminId);

  return { items, hasMore, unreadTotal };
}

async function countUnread(adminId) {
  const [row] = await Conversation.aggregate([
    { $match: { admin: new mongoose.Types.ObjectId(String(adminId)), unreadCount: { $gt: 0 } } },
    { $group: { _id: null, conversations: { $sum: 1 } } },
  ]);
  return row?.conversations ?? 0;
}

async function getConversation(adminId, conversationId) {
  return toConversationDTO(await findOwned(adminId, conversationId));
}

/** Messages oldest-to-newest. Page backwards with `before` = id of the oldest message shown. */
async function listMessages(adminId, conversationId, { before, limit } = {}) {
  const conversation = await findOwned(adminId, conversationId);
  const pageSize = clampLimit(limit, DEFAULT_MESSAGE_LIMIT);

  const query = threadQuery(adminId, conversation.waId);
  if (before) {
    assertObjectId(before, 'Message');
    query._id = { $lt: new mongoose.Types.ObjectId(String(before)) };
  }

  const docs = await WhatsAppMessage.find(query).sort({ _id: -1 }).limit(pageSize + 1).lean();
  const hasMore = docs.length > pageSize;
  return { items: docs.slice(0, pageSize).reverse().map(toMessageDTO), hasMore };
}

/* -------------------------------------------------------------- read state */

/**
 * Clears the unread badge and sends a read receipt (blue ticks) to the
 * customer for their latest message. The receipt is best effort.
 */
async function markRead(adminId, conversationId) {
  assertObjectId(conversationId, 'Conversation');
  const before = await Conversation.findOneAndUpdate(
    { _id: conversationId, admin: adminId },
    { $set: { unreadCount: 0 } },
    { returnDocument: 'before' }
  );
  if (!before) throw new ApiError(404, 'Conversation not found');
  if (before.unreadCount === 0) return { id: conversationId, unread: 0 };

  publish(adminId, 'read', { conversationId: String(before._id) });

  const latest = await WhatsAppMessage.findOne({ admin: adminId, direction: 'in', from: before.waId })
    .sort({ _id: -1 })
    .select('waMessageId')
    .lean();
  if (latest?.waMessageId) {
    getClientForAdmin(adminId)
      .then((client) => client.markAsRead(latest.waMessageId))
      .catch((error) => console.warn('[inbox] read receipt not sent:', error.message));
  }
  return { id: conversationId, unread: 0 };
}

/* -------------------------------------------------------------------- send */

function buildSpec(payload) {
  if (payload.type === 'text') {
    return { spec: { type: 'text', body: payload.body, previewUrl: true }, text: payload.body };
  }
  const variables = (payload.variables || []).map((v) => String(v));
  return {
    spec: {
      type: 'template',
      name: payload.name,
      language: payload.language || 'en_US',
      components: variables.length
        ? [{ type: 'body', parameters: variables.map((text) => ({ type: 'text', text })) }]
        : [],
    },
    text: (typeof payload.preview === 'string' && payload.preview.trim()) || `Template: ${payload.name}`,
  };
}

/**
 * Sends a reply from the inbox. The message is stored first, so a failure
 * still shows up in the thread (with the reason) instead of vanishing.
 */
async function sendMessage(adminId, conversationId, payload) {
  const conversation = await findOwned(adminId, conversationId);

  if (payload.type === 'text') {
    const lastInbound = conversation.lastInboundAt ? conversation.lastInboundAt.getTime() : 0;
    if (Date.now() - lastInbound > WINDOW_MS) {
      throw new ApiError(
        422,
        'The 24-hour customer service window is closed. Send an approved template to restart the conversation.'
      );
    }
  }

  const { spec, text } = buildSpec(payload);
  const body = buildMessageBody(spec);
  const client = await getClientForAdmin(adminId);

  const log = await WhatsAppMessage.create({
    admin: adminId,
    direction: 'out',
    conversation: conversation._id,
    source: 'chat',
    to: conversation.waId,
    type: body.type,
    body,
    text: text.slice(0, 4096),
    clientRef: typeof payload.clientRef === 'string' ? payload.clientRef.slice(0, 64) : null,
    status: 'queued',
  });

  let sendError = null;
  try {
    const result = await client.send(conversation.waId, body);
    log.status = 'sent';
    log.waMessageId = result.messageId;
    log.sentAt = new Date();
  } catch (error) {
    sendError = error;
    log.status = 'failed';
    log.failedAt = new Date();
    log.error =
      error instanceof WhatsAppApiError
        ? errorFields(error)
        : { code: null, message: String(error.message).slice(0, 500), retryable: null };
  }
  log.attempts = 1;
  await log.save();

  const updated = await Conversation.findByIdAndUpdate(
    conversation._id,
    { $set: lastMessageFields(log), $max: { lastMessageAt: log.createdAt } },
    { returnDocument: 'after' }
  );

  const message = toMessageDTO(log);
  publish(adminId, 'message', { conversation: toConversationDTO(updated), message });

  if (sendError) throw toHttpError(sendError);
  return message;
}

/* ------------------------------------------------------------- new chats */

async function startConversation(adminId, { phone, name }) {
  const waId = normalizeRecipient(phone);
  if (!waId) throw new ApiError(400, 'Enter the number with country code, e.g. 919876543210');

  const cleanName = typeof name === 'string' ? name.trim().slice(0, 120) : '';
  const update = { $setOnInsert: { lastMessageAt: new Date() } };
  if (cleanName) update.$set = { name: cleanName };

  let conversation;
  try {
    conversation = await Conversation.findOneAndUpdate({ admin: adminId, waId }, update, {
      upsert: true,
      returnDocument: 'after',
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    conversation = await Conversation.findOne({ admin: adminId, waId }); // lost a create race
  }
  return toConversationDTO(conversation);
}

/* --------------------------------------------------------------- templates */

const UNSUPPORTED_BUTTONS = new Set(['COPY_CODE', 'OTP', 'FLOW', 'CATALOG', 'MPM', 'SPM']);

/**
 * Converts a Meta template to what the template picker shows. Returns null for
 * templates the inbox cannot fill in yet: media headers, header variables,
 * named variables, dynamic URL buttons and authentication (OTP) templates.
 */
function toPickerTemplate(t) {
  if (t.status !== 'APPROVED') return null;
  const category = String(t.category || '').toLowerCase();
  if (category === 'authentication') return null;

  const part = (type) => (t.components || []).find((c) => c.type === type);
  const header = part('HEADER');
  const body = part('BODY');
  const footer = part('FOOTER');
  const buttons = part('BUTTONS')?.buttons || [];

  if (!body?.text) return null;
  if (/\{\{\s*[a-z_]/i.test(body.text)) return null; // named parameters
  if (header && (header.format !== 'TEXT' || /\{\{/.test(header.text || ''))) return null;
  if (buttons.some((b) => UNSUPPORTED_BUTTONS.has(b.type) || (b.type === 'URL' && /\{\{/.test(b.url || '')))) {
    return null;
  }

  const varCount = new Set(body.text.match(/\{\{\d+\}\}/g) || []).size;
  const sample = body.example?.body_text?.[0] || [];
  return {
    id: `${t.name}:${t.language}`,
    name: t.name,
    language: t.language,
    category,
    status: 'approved',
    header: header?.text || null,
    body: body.text,
    footer: footer?.text || null,
    buttons: buttons.map((b) => b.text).filter(Boolean),
    sample: Array.from({ length: varCount }, (_, i) => String(sample[i] ?? '')),
  };
}

async function listTemplates(adminId) {
  const settings = await AdminSettings.findOne({ admin: adminId }).select('whatsappBusinessAccountId').lean();
  const wabaId = settings?.whatsappBusinessAccountId;
  if (!wabaId) {
    throw new ApiError(400, 'Add your WhatsApp Business Account ID in Settings to load templates.');
  }

  const client = await getClientForAdmin(adminId);
  let raw;
  try {
    raw = await client.listTemplates(wabaId);
  } catch (error) {
    throw toHttpError(error);
  }

  const approved = raw.filter((t) => t.status === 'APPROVED');
  const templates = approved.map(toPickerTemplate).filter(Boolean);
  return { templates, skipped: approved.length - templates.length };
}

/* ------------------------------------------------------------------- media */

/** Streams an inbound media file. Only media that arrived in this admin's inbox can be fetched. */
async function streamMedia(adminId, mediaId, res) {
  if (!/^\d{5,40}$/.test(String(mediaId))) throw new ApiError(404, 'Media not found');
  const owned = await WhatsAppMessage.exists({ admin: adminId, 'media.id': String(mediaId) });
  if (!owned) throw new ApiError(404, 'Media not found');

  const client = await getClientForAdmin(adminId);
  let download;
  try {
    download = await client.downloadMedia(mediaId);
  } catch (error) {
    throw toHttpError(error);
  }

  res.set({
    'Content-Type': download.mimeType || 'application/octet-stream',
    'Cache-Control': 'private, max-age=3600',
    ...(download.size && { 'Content-Length': String(download.size) }),
  });
  Readable.fromWeb(download.response.body).pipe(res);
}

/* ------------------------------------------------------------ bot handoff */

/** Lets chatbot flows answer this customer again after a hand-off to the team. */
async function resumeBot(adminId, conversationId) {
  assertObjectId(conversationId, 'Conversation');
  const conversation = await Conversation.findOneAndUpdate(
    { _id: conversationId, admin: adminId },
    { $set: { botPausedUntil: null, handoff: { team: null, flowName: null, at: null } } },
    { returnDocument: 'after' }
  );
  if (!conversation) throw new ApiError(404, 'Conversation not found');
  const dto = toConversationDTO(conversation);
  publish(adminId, 'handoff', { conversation: dto });
  return dto;
}

module.exports = {
  resumeBot,
  listConversations,
  getConversation,
  listMessages,
  markRead,
  sendMessage,
  startConversation,
  listTemplates,
  streamMedia,
};
