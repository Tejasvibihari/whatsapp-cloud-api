const mongoose = require('mongoose');

const SOURCES = ['api', 'broadcast', 'chat', 'bot', 'webhook'];
const DIRECTIONS = ['in', 'out'];
// "received" is the only status an inbound message has.
const STATUSES = ['queued', 'sent', 'delivered', 'read', 'failed', 'received'];

/**
 * One row per WhatsApp message, in either direction.
 *  - outbound: created before sending, so queued jobs can record their outcome
 *    and the webhook can move it to delivered / read / failed by waMessageId.
 *  - inbound:  created by the webhook when a customer writes to us.
 *
 * The customer's number is `to` for outbound and `from` for inbound.
 */
const whatsappMessageSchema = new mongoose.Schema(
  {
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
      index: true,
    },
    // The WhatsApp account (number) this belongs to. See accounts/account.model.js.
    account: { type: mongoose.Schema.Types.ObjectId, ref: 'WhatsAppAccount', default: null },
    direction: { type: String, enum: DIRECTIONS, default: 'out' },
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', default: null },
    // Groups messages sent together (a broadcast, a bulk request).
    batchId: { type: String, default: null },
    source: { type: String, enum: SOURCES, default: 'api' },
    to: {
      type: String,
      required() {
        return this.direction !== 'in';
      },
    },
    from: { type: String, default: null },
    type: { type: String, required: true },
    // Outbound: message part of the Cloud API payload (see buildMessageBody).
    // Inbound: the raw message object from the webhook.
    body: { type: mongoose.Schema.Types.Mixed, required: true },
    // Human-readable text shown in the inbox (text body, caption, template preview...).
    text: { type: String, default: '' },
    media: {
      id: { type: String, default: null },
      mimeType: { type: String, default: null },
      filename: { type: String, default: null },
      caption: { type: String, default: null },
    },
    // Outbound: the wamid we replied to. Inbound: the wamid the customer replied to / reacted to.
    replyTo: { type: String, default: null },
    // Echoed back to the dashboard so it can match its optimistic bubble.
    clientRef: { type: String, default: null },
    status: { type: String, enum: STATUSES, default: 'queued' },
    waMessageId: { type: String },
    attempts: { type: Number, default: 0 },
    error: {
      code: { type: Number, default: null },
      message: { type: String, default: null },
      retryable: { type: Boolean, default: null },
    },
    sentAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    readAt: { type: Date, default: null },
    failedAt: { type: Date, default: null },
    // Inbound: when the customer sent it (from Meta's timestamp).
    receivedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

whatsappMessageSchema.index({ admin: 1, batchId: 1, status: 1 });
whatsappMessageSchema.index({ waMessageId: 1 }, { sparse: true });
// Meta retries webhooks: the same inbound wamid must only be stored once per admin.
whatsappMessageSchema.index(
  { admin: 1, waMessageId: 1 },
  { unique: true, partialFilterExpression: { waMessageId: { $type: 'string' } } }
);
// Chat thread lookups (customer number in either direction, newest first, paged by _id).
whatsappMessageSchema.index({ admin: 1, account: 1, to: 1, _id: -1 });
whatsappMessageSchema.index({ admin: 1, account: 1, from: 1, _id: -1 });
// Media proxy ownership check.
whatsappMessageSchema.index({ admin: 1, 'media.id': 1 }, { sparse: true });

const WhatsAppMessage = mongoose.model('WhatsAppMessage', whatsappMessageSchema);

module.exports = WhatsAppMessage;
module.exports.SOURCES = SOURCES;
module.exports.STATUSES = STATUSES;
module.exports.DIRECTIONS = DIRECTIONS;
