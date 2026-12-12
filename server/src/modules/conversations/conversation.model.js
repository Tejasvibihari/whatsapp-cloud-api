const mongoose = require('mongoose');

/**
 * One chat per (admin, WhatsApp account, customer number). The messages themselves live in
 * WhatsAppMessage; this row is the inbox entry: who, last message, unread count
 * and when the 24-hour customer service window closes.
 */
const conversationSchema = new mongoose.Schema(
  {
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
    // The WhatsApp account (number) this belongs to. See accounts/account.model.js.
    account: { type: mongoose.Schema.Types.ObjectId, ref: 'WhatsAppAccount', default: null },
    // Customer's WhatsApp number: digits only, with country code.
    waId: { type: String, required: true },
    // WhatsApp profile name (from the webhook) or the name typed when starting a chat.
    name: { type: String, default: '', trim: true, maxlength: 120 },
    unreadCount: { type: Number, default: 0, min: 0 },
    lastMessage: {
      id: { type: mongoose.Schema.Types.ObjectId, default: null },
      direction: { type: String, default: null },
      type: { type: String, default: null },
      text: { type: String, default: '' },
      status: { type: String, default: null },
    },
    lastMessageAt: { type: Date, default: null },
    // Free-form replies are allowed for 24h after this.
    lastInboundAt: { type: Date, default: null },
    // Set when a flow hands the chat to a person: flows stay quiet until then
    // (or until an agent resumes the bot from the inbox).
    botPausedUntil: { type: Date, default: null },
    handoff: {
      team: { type: String, default: null },
      flowName: { type: String, default: null },
      at: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

// One chat per customer per WhatsApp account (the same customer can write to two numbers).
conversationSchema.index({ admin: 1, account: 1, waId: 1 }, { unique: true });
conversationSchema.index({ admin: 1, account: 1, lastMessageAt: -1 });

const Conversation = mongoose.model('Conversation', conversationSchema);

module.exports = Conversation;
