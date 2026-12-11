const crypto = require('crypto');
const env = require('../../config/env');
const { normalizeRecipient } = require('../../integrations/whatsapp');
const AdminSettings = require('../admin/adminSettings.model');
const WhatsAppMessage = require('../whatsapp/whatsappMessage.model');
const Conversation = require('../conversations/conversation.model');
const { toMessageDTO, toConversationDTO, lastMessageFields } = require('../conversations/conversation.presenter');
const { publish } = require('../../realtime/inboxEvents');
const { handleInbound: runFlows } = require('../flows/flow.engine');

const MEDIA_TYPES = ['image', 'video', 'audio', 'document', 'sticker'];
const MEDIA_LABELS = { image: 'Photo', video: 'Video', audio: 'Audio', document: 'Document', sticker: 'Sticker' };
// Outbound statuses only ever move forward: a late "delivered" must not undo "read".
const STATUS_RANK = { queued: 0, sent: 1, delivered: 2, read: 3 };

let warnedNoSecret = false;

/* ------------------------------------------------------------------ verify */

/** GET handshake: Meta sends hub.verify_token, we echo hub.challenge if it matches. */
async function isValidVerifyToken(token) {
  if (!token) return false;
  if (env.whatsapp.webhookVerifyToken && token === env.whatsapp.webhookVerifyToken) return true;
  return Boolean(await AdminSettings.exists({ webhookVerifyToken: String(token) }));
}

/** POST authenticity: HMAC-SHA256 of the raw body with the Meta App Secret. */
function hasValidSignature(req) {
  if (!env.whatsapp.appSecret) {
    if (!warnedNoSecret) {
      warnedNoSecret = true;
      console.warn('[webhook] WHATSAPP_APP_SECRET is not set - webhook signatures are NOT verified');
    }
    return true;
  }
  const header = req.get('x-hub-signature-256') || '';
  if (!req.rawBody || !header.startsWith('sha256=')) return false;

  const expected = Buffer.from(
    `sha256=${crypto.createHmac('sha256', env.whatsapp.appSecret).update(req.rawBody).digest('hex')}`
  );
  const received = Buffer.from(header);
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

/* ----------------------------------------------------------------- inbound */

/** Turns any inbound message type into inbox text (+ media / reply info). */
function describeInbound(msg) {
  const replyTo = msg.context?.id || null;
  const type = msg.type;

  if (type === 'text') return { text: msg.text?.body || '', replyTo };

  if (MEDIA_TYPES.includes(type)) {
    const m = msg[type] || {};
    const label = type === 'audio' && m.voice ? 'Voice message' : MEDIA_LABELS[type];
    return {
      text: m.caption || (type === 'document' && m.filename) || label,
      media: { id: m.id || null, mimeType: m.mime_type || null, filename: m.filename || null, caption: m.caption || null },
      replyTo,
    };
  }

  switch (type) {
    case 'location': {
      const l = msg.location || {};
      const place = [l.name, l.address].filter(Boolean).join(', ');
      return { text: `Location: ${place ? `${place} ` : ''}(${l.latitude}, ${l.longitude})`, replyTo };
    }
    case 'contacts': {
      const names = (msg.contacts || []).map((c) => c.name?.formatted_name).filter(Boolean);
      return { text: `Shared contact: ${names.join(', ') || 'contact card'}`, replyTo };
    }
    case 'button':
      return { text: msg.button?.text || 'Tapped a button', replyTo };
    case 'interactive': {
      const i = msg.interactive || {};
      return { text: i.button_reply?.title || i.list_reply?.title || (i.nfm_reply ? 'Submitted a form' : 'Interactive reply'), replyTo };
    }
    case 'reaction': {
      const emoji = msg.reaction?.emoji;
      return { text: emoji ? `Reacted ${emoji}` : 'Removed a reaction', replyTo: msg.reaction?.message_id || null };
    }
    case 'order':
      return { text: 'Sent an order', replyTo };
    case 'system':
      return { text: msg.system?.body || 'System message', replyTo };
    default:
      return { text: msg.errors?.[0]?.title || 'Unsupported message type', replyTo };
  }
}

async function recordInbound(adminId, msg, profileName) {
  const waId = normalizeRecipient(msg.from) || String(msg.from);
  const receivedAt = msg.timestamp ? new Date(Number(msg.timestamp) * 1000) : new Date();
  const info = describeInbound(msg);

  let message;
  try {
    message = await WhatsAppMessage.create({
      admin: adminId,
      direction: 'in',
      source: 'webhook',
      from: waId,
      type: msg.type || 'unknown',
      body: msg,
      text: String(info.text || '').slice(0, 4096),
      media: info.media,
      replyTo: info.replyTo,
      status: 'received',
      waMessageId: msg.id,
      receivedAt,
    });
  } catch (error) {
    if (error.code === 11000) return; // Meta retried a webhook we already stored.
    throw error;
  }

  const upsert = () =>
    Conversation.findOneAndUpdate(
      { admin: adminId, waId },
      {
        $setOnInsert: { name: profileName || '' },
        $set: lastMessageFields(message),
        $max: { lastMessageAt: receivedAt, lastInboundAt: receivedAt },
        $inc: { unreadCount: 1 },
      },
      { upsert: true, returnDocument: 'after' }
    );
  let conversation;
  try {
    conversation = await upsert();
  } catch (error) {
    if (error.code !== 11000) throw error;
    conversation = await upsert(); // two first messages raced to create the chat
  }

  // Fill in the profile name for chats the admin started before the customer replied.
  if (profileName && !conversation.name) {
    conversation.name = profileName;
    await Conversation.updateOne({ _id: conversation._id, name: '' }, { $set: { name: profileName } });
  }
  await WhatsAppMessage.updateOne({ _id: message._id }, { $set: { conversation: conversation._id } });

  publish(adminId, 'message', {
    conversation: toConversationDTO(conversation),
    message: toMessageDTO(message),
  });

  // Chatbot flows reply in the background; messages from one customer stay in order.
  runFlows({ adminId, waId, msg, profileName: profileName || conversation.name });
}

/* ---------------------------------------------------------------- statuses */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function recordStatus(adminId, s) {
  const find = () => WhatsAppMessage.findOne({ admin: adminId, waMessageId: s.id, direction: { $ne: 'in' } });
  let message = await find();
  if (!message) {
    // A receipt can beat the send call that stores the wamid. Look once more.
    await sleep(2000);
    message = await find();
  }
  if (!message) return; // Sent from outside this platform.

  const at = s.timestamp ? new Date(Number(s.timestamp) * 1000) : new Date();

  if (s.status === 'failed') {
    if (message.status === 'read') return;
    const e = s.errors?.[0] || {};
    message.status = 'failed';
    message.failedAt = at;
    message.error = {
      code: e.code ?? null,
      message: String(e.error_data?.details || e.message || e.title || 'Message failed').slice(0, 500),
      retryable: false,
    };
  } else if (s.status in STATUS_RANK) {
    if (message.status === 'failed') return;
    if (STATUS_RANK[s.status] <= (STATUS_RANK[message.status] ?? -1)) return;
    message.status = s.status;
    if (!message.sentAt) message.sentAt = at;
    if (s.status !== 'sent' && !message.deliveredAt) message.deliveredAt = at;
    if (s.status === 'read') message.readAt = at;
  } else {
    return;
  }

  await message.save();
  await Conversation.updateOne(
    { admin: adminId, 'lastMessage.id': message._id },
    { $set: { 'lastMessage.status': message.status } }
  );

  publish(adminId, 'status', {
    id: String(message._id),
    status: message.status,
    error: toMessageDTO(message).error,
  });
}

/* ------------------------------------------------------------------- entry */

/**
 * Processes one webhook POST body. A phone number id is normally owned by one
 * admin, but if several admins saved the same number each gets the event.
 */
async function processPayload(body) {
  if (body?.object !== 'whatsapp_business_account') return;

  for (const entry of body.entry || []) {
    for (const change of entry.changes || []) {
      if (change.field !== 'messages') continue;
      const value = change.value || {};
      const phoneNumberId = value.metadata?.phone_number_id;
      if (!phoneNumberId) continue;

      const owners = await AdminSettings.find({ whatsappPhoneNumberId: String(phoneNumberId) }).select('admin').lean();
      if (owners.length === 0) {
        console.warn(`[webhook] no admin has phone number id ${phoneNumberId}; event ignored`);
        continue;
      }
      // Webhook health for the dashboard header and Settings.
      await AdminSettings.updateMany({ whatsappPhoneNumberId: String(phoneNumberId) }, { $set: { lastWebhookAt: new Date() } }).catch(() => {});

      const names = new Map((value.contacts || []).map((c) => [c.wa_id, c.profile?.name || '']));
      for (const { admin } of owners) {
        for (const msg of value.messages || []) {
          try {
            await recordInbound(admin, msg, names.get(msg.from));
          } catch (error) {
            console.error('[webhook] failed to store inbound message', msg?.id, error.message);
          }
        }
        for (const status of value.statuses || []) {
          try {
            await recordStatus(admin, status);
          } catch (error) {
            console.error('[webhook] failed to apply status', status?.id, error.message);
          }
        }
      }

      for (const err of value.errors || []) {
        console.warn(`[webhook] WhatsApp reported an error for ${phoneNumberId}: ${err.code} ${err.title}`);
      }
    }
  }
}

module.exports = { isValidVerifyToken, hasValidSignature, processPayload, describeInbound };
