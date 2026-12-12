const { Readable } = require('stream');
const mongoose = require('mongoose');
const ApiError = require('../../utils/ApiError');
const {
  WhatsAppApiError,
  buildMessageBody,
  normalizeRecipient,
  assertMediaFile,
  MEDIA_RULES,
} = require('../../integrations/whatsapp');
const WhatsAppMessage = require('../whatsapp/whatsappMessage.model');
const { getClient } = require('../whatsapp/whatsapp.credentials');
const { own, scopeKey } = require('../accounts/scope');
const { toHttpError, errorFields } = require('../whatsapp/whatsapp.service');
const { publish } = require('../../realtime/inboxEvents');
const templateService = require('../templates/template.service');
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

async function findOwned(scope, conversationId) {
  assertObjectId(conversationId, 'Conversation');
  const conversation = await Conversation.findOne({ _id: conversationId, ...own(scope) });
  if (!conversation) throw new ApiError(404, 'Conversation not found');
  return conversation;
}

/** Every message with this customer, in either direction (chat, broadcasts, API sends). */
function threadQuery(scope, waId) {
  return {
    ...own(scope),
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
async function listConversations(scope, { search, before, limit } = {}) {
  const pageSize = clampLimit(limit, DEFAULT_LIST_LIMIT);
  const query = { ...own(scope) };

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
  const unreadTotal = term || before ? undefined : await countUnread(scope);

  return { items, hasMore, unreadTotal };
}

async function countUnread(scope) {
  const [row] = await Conversation.aggregate([
    { $match: { ...own(scope), unreadCount: { $gt: 0 } } },
    { $group: { _id: null, conversations: { $sum: 1 } } },
  ]);
  return row?.conversations ?? 0;
}

async function getConversation(scope, conversationId) {
  return toConversationDTO(await findOwned(scope, conversationId));
}

/** Messages oldest-to-newest. Page backwards with `before` = id of the oldest message shown. */
async function listMessages(scope, conversationId, { before, limit } = {}) {
  const conversation = await findOwned(scope, conversationId);
  const pageSize = clampLimit(limit, DEFAULT_MESSAGE_LIMIT);

  const query = threadQuery(scope, conversation.waId);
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
async function markRead(scope, conversationId) {
  assertObjectId(conversationId, 'Conversation');
  const before = await Conversation.findOneAndUpdate(
    { _id: conversationId, ...own(scope) },
    { $set: { unreadCount: 0 } },
    { returnDocument: 'before' }
  );
  if (!before) throw new ApiError(404, 'Conversation not found');
  if (before.unreadCount === 0) return { id: conversationId, unread: 0 };

  publish(scope, 'read', { conversationId: String(before._id) });

  const latest = await WhatsAppMessage.findOne({ ...own(scope), direction: 'in', from: before.waId })
    .sort({ _id: -1 })
    .select('waMessageId')
    .lean();
  if (latest?.waMessageId) {
    getClient(scope)
      .then((client) => client.markAsRead(latest.waMessageId))
      .catch((error) => console.warn('[inbox] read receipt not sent:', error.message));
  }
  return { id: conversationId, unread: 0 };
}

/* -------------------------------------------------------------------- send */

const locationText = (l) => {
  const place = [l.name, l.address].filter(Boolean).join(', ');
  return `Location: ${place ? `${place} ` : ''}(${l.latitude}, ${l.longitude})`;
};

/** Friendly spec + inbox text (+ media info) for a JSON send from the inbox. */
function buildSpec(payload) {
  if (payload.type === 'text') {
    return { spec: { type: 'text', body: payload.body, previewUrl: true }, text: payload.body };
  }
  if (payload.type === 'location') {
    const spec = {
      type: 'location',
      latitude: Number(payload.latitude),
      longitude: Number(payload.longitude),
      name: payload.name?.trim() || undefined,
      address: payload.address?.trim() || undefined,
    };
    return { spec, text: locationText(spec) };
  }
  if (payload.type === 'contacts') {
    const contacts = payload.contacts.map((c) => ({ name: c.name.trim(), phone: c.phone.trim() }));
    return { spec: { type: 'contacts', contacts }, text: `Shared contact: ${contacts.map((c) => c.name).join(', ')}` };
  }

  const variables = (payload.variables || []).map((v) => String(v));
  const components = [];
  let media = null;
  if (payload.headerMedia) {
    const { type, id } = payload.headerMedia;
    components.push({ type: 'header', parameters: [{ type, [type]: { id } }] });
    media = { id, mimeType: payload.headerMedia.mimeType || null, filename: payload.headerMedia.filename || null };
  }
  if (variables.length) {
    components.push({ type: 'body', parameters: variables.map((text) => ({ type: 'text', text })) });
  }
  return {
    spec: { type: 'template', name: payload.name, language: payload.language || 'en_US', components },
    text: (typeof payload.preview === 'string' && payload.preview.trim()) || `Template: ${payload.name}`,
    media,
  };
}

/** Anything but a template needs the customer to have written in the last 24 hours. */
function assertWindowOpen(conversation) {
  const lastInbound = conversation.lastInboundAt ? conversation.lastInboundAt.getTime() : 0;
  if (Date.now() - lastInbound > WINDOW_MS) {
    throw new ApiError(
      422,
      'The 24-hour customer service window is closed. Send an approved template to restart the conversation.'
    );
  }
}

/**
 * Stores, sends and publishes one outbound message. The message is stored
 * first, so a failure still shows up in the thread (with the reason) instead
 * of vanishing.
 */
async function deliver(scope, conversation, client, body, { text, media, clientRef }) {
  const log = await WhatsAppMessage.create({
    ...own(scope),
    direction: 'out',
    conversation: conversation._id,
    source: 'chat',
    to: conversation.waId,
    type: body.type,
    body,
    text: text.slice(0, 4096),
    ...(media && { media }),
    clientRef: typeof clientRef === 'string' ? clientRef.slice(0, 64) : null,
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
  publish(scope, 'message', { conversation: toConversationDTO(updated), message });

  if (sendError) throw toHttpError(sendError);
  return message;
}

/** Sends a reply from the inbox: text, template, location or contact card. */
async function sendMessage(scope, conversationId, payload) {
  const conversation = await findOwned(scope, conversationId);
  if (payload.type !== 'template') assertWindowOpen(conversation);

  if (payload.headerMedia) {
    // Only media this admin uploaded through the inbox may be attached.
    const known = await uploadedMedia.get(scope, payload.headerMedia.id);
    if (!known) throw new ApiError(400, 'Upload the header file again, the upload has expired.');
    payload = { ...payload, headerMedia: { ...payload.headerMedia, ...known } };
  }

  const { spec, text, media } = buildSpec(payload);
  const body = buildMessageBody(spec);
  const client = await getClient(scope);
  return deliver(scope, conversation, client, body, { text, media, clientRef: payload.clientRef });
}

/* ------------------------------------------------------------------ media */

// Media uploaded for a template header, remembered briefly so the follow-up
// send can only attach this admin's own uploads.
const uploadedMedia = {
  ttlMs: 6 * 60 * 60 * 1000,
  entries: new Map(),
  key: (scope, id) => `${scopeKey(scope)}:${id}`,
  set(scope, id, info) {
    this.entries.set(this.key(scope, id), { ...info, at: Date.now() });
    if (this.entries.size > 5000) this.entries.delete(this.entries.keys().next().value);
  },
  async get(scope, id) {
    const hit = this.entries.get(this.key(scope, id));
    if (hit && Date.now() - hit.at < this.ttlMs) return { mimeType: hit.mimeType, filename: hit.filename };
    return null;
  },
};

async function uploadFile(client, kind, file) {
  assertMediaFile(kind, file);
  try {
    return await client.uploadMedia(file);
  } catch (error) {
    throw toHttpError(error);
  }
}

/**
 * Sends a photo, video, audio file or document from the inbox.
 * `file` is { buffer, mimeType, filename }.
 */
async function sendMedia(scope, conversationId, { kind, caption, clientRef }, file) {
  const conversation = await findOwned(scope, conversationId);
  assertWindowOpen(conversation);

  const client = await getClient(scope);
  const { id } = await uploadFile(client, kind, file);

  const cleanCaption = typeof caption === 'string' ? caption.trim().slice(0, 1024) : '';
  const withCaption = cleanCaption && kind !== 'audio';
  const body = buildMessageBody({
    type: kind,
    mediaId: id,
    ...(withCaption && { caption: cleanCaption }),
    ...(kind === 'document' && { filename: file.filename }),
  });

  return deliver(scope, conversation, client, body, {
    text: (withCaption && cleanCaption) || (kind === 'document' && file.filename) || MEDIA_RULES[kind].label,
    media: {
      id,
      mimeType: file.mimeType,
      filename: kind === 'document' ? file.filename : null,
      caption: withCaption ? cleanCaption : null,
    },
    clientRef,
  });
}

/** Uploads a file without sending it (e.g. the image header of a template). Resolves to { id, kind }. */
async function uploadMedia(scope, kind, file) {
  const client = await getClient(scope);
  const { id } = await uploadFile(client, kind, file);
  uploadedMedia.set(scope, id, { mimeType: file.mimeType, filename: file.filename });
  return { id, kind, mimeType: file.mimeType, filename: file.filename };
}

/* ------------------------------------------------------------- new chats */

async function startConversation(scope, { phone, name }) {
  if (!scope.account) throw new ApiError(400, 'Connect a WhatsApp account in Settings before starting chats.');
  const waId = normalizeRecipient(phone);
  if (!waId) throw new ApiError(400, 'Enter the number with country code, e.g. 919876543210');

  const cleanName = typeof name === 'string' ? name.trim().slice(0, 120) : '';
  const update = { $setOnInsert: { lastMessageAt: new Date() } };
  if (cleanName) update.$set = { name: cleanName };

  let conversation;
  try {
    conversation = await Conversation.findOneAndUpdate({ ...own(scope), waId }, update, {
      upsert: true,
      returnDocument: 'after',
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    conversation = await Conversation.findOne({ ...own(scope), waId }); // lost a create race
  }
  return toConversationDTO(conversation);
}

/* --------------------------------------------------------------- templates */

/** Approved templates the inbox can send: { templates, skipped }. */
async function listTemplates(scope) {
  const approved = await templateService.listTemplates(scope, { status: 'approved' });
  const templates = approved.filter((t) => t.chatSendable);
  return { templates, skipped: approved.length - templates.length };
}

/* ------------------------------------------------------------------- media */

/** Streams an inbound media file. Only media that arrived in this admin's inbox can be fetched. */
async function streamMedia(scope, mediaId, res) {
  if (!/^\d{5,40}$/.test(String(mediaId))) throw new ApiError(404, 'Media not found');
  const owned = await WhatsAppMessage.exists({ ...own(scope), 'media.id': String(mediaId) });
  if (!owned) throw new ApiError(404, 'Media not found');

  const client = await getClient(scope);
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
async function resumeBot(scope, conversationId) {
  assertObjectId(conversationId, 'Conversation');
  const conversation = await Conversation.findOneAndUpdate(
    { _id: conversationId, ...own(scope) },
    { $set: { botPausedUntil: null, handoff: { team: null, flowName: null, at: null } } },
    { returnDocument: 'after' }
  );
  if (!conversation) throw new ApiError(404, 'Conversation not found');
  const dto = toConversationDTO(conversation);
  publish(scope, 'handoff', { conversation: dto });
  return dto;
}

module.exports = {
  resumeBot,
  listConversations,
  getConversation,
  listMessages,
  markRead,
  sendMessage,
  sendMedia,
  uploadMedia,
  startConversation,
  listTemplates,
  streamMedia,
};
