const mongoose = require('mongoose');

const SOURCES = ['api', 'broadcast', 'chat', 'bot'];
const STATUSES = ['queued', 'sent', 'delivered', 'read', 'failed'];

/**
 * One row per outbound WhatsApp message. Created before sending so queued
 * bulk jobs have somewhere to record their outcome, and so the webhook handler
 * (later) can update delivered/read by waMessageId.
 */
const whatsappMessageSchema = new mongoose.Schema(
  {
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
      index: true,
    },
    // Groups messages sent together (a broadcast, a bulk request).
    batchId: { type: String, default: null },
    source: { type: String, enum: SOURCES, default: 'api' },
    to: { type: String, required: true },
    type: { type: String, required: true },
    // Message part of the Cloud API payload (see buildMessageBody).
    body: { type: mongoose.Schema.Types.Mixed, required: true },
    replyTo: { type: String, default: null },
    status: { type: String, enum: STATUSES, default: 'queued' },
    waMessageId: { type: String },
    attempts: { type: Number, default: 0 },
    error: {
      code: { type: Number, default: null },
      message: { type: String, default: null },
      retryable: { type: Boolean, default: null },
    },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

whatsappMessageSchema.index({ admin: 1, batchId: 1, status: 1 });
whatsappMessageSchema.index({ waMessageId: 1 }, { sparse: true });

const WhatsAppMessage = mongoose.model('WhatsAppMessage', whatsappMessageSchema);

module.exports = WhatsAppMessage;
module.exports.SOURCES = SOURCES;
module.exports.STATUSES = STATUSES;
