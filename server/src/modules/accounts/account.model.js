const mongoose = require('mongoose');

// What the number is used for. Only a label + colour in the dashboard.
const PURPOSES = ['general', 'marketing', 'notifications', 'support'];

/**
 * One WhatsApp phone number of a Meta account (see metaAccount.model.js).
 * This is the unit chats, messages, flows and broadcasts belong to: the
 * `account` field on those documents points here.
 *
 * The credentials (token, WABA, API version) live on the parent MetaAccount.
 * accessToken / wabaId / graphApiVersion / webhookVerifyToken here are only
 * read once, to migrate data saved before Meta accounts existed.
 */
const whatsappAccountSchema = new mongoose.Schema(
  {
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true, index: true },
    metaAccount: { type: mongoose.Schema.Types.ObjectId, ref: 'MetaAccount', default: null, index: true },
    // Your own label, e.g. "Customer care". Defaults to the display number.
    name: { type: String, default: '', trim: true, maxlength: 60 },
    purpose: { type: String, enum: PURPOSES, default: 'general' },
    phoneNumberId: { type: String, default: '', trim: true },
    // From Meta (Sync numbers / connection check).
    displayNumber: { type: String, default: '' },
    verifiedName: { type: String, default: '' },
    qualityRating: { type: String, default: null },
    metaStatus: { type: String, default: null },
    nameStatus: { type: String, default: null },
    codeVerification: { type: String, default: null },
    messagingTier: { type: String, default: null },
    // false once Meta stops listing the number for this account.
    onMeta: { type: Boolean, default: true },
    lastWebhookAt: { type: Date, default: null },
    // Default number of its Meta account.
    isDefault: { type: Boolean, default: false },

    // Legacy (pre Meta-account) credentials, see above.
    wabaId: { type: String, default: '', trim: true },
    graphApiVersion: { type: String, default: '', trim: true },
    accessToken: { type: String, default: '' },
    webhookVerifyToken: { type: String, default: '', trim: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = String(ret._id);
        ret.metaAccountId = ret.metaAccount ? String(ret.metaAccount) : null;
        ret.label = ret.name || ret.displayNumber || `ID ${ret.phoneNumberId}`;
        for (const k of ['accessToken', 'wabaId', 'graphApiVersion', 'webhookVerifyToken', '__v', 'metaAccount']) delete ret[k];
        return ret;
      },
    },
  }
);

// Webhooks are routed by phone number id: one number belongs to one account.
whatsappAccountSchema.index(
  { phoneNumberId: 1 },
  { unique: true, partialFilterExpression: { phoneNumberId: { $type: 'string', $gt: '' } } }
);

const WhatsAppAccount = mongoose.model('WhatsAppAccount', whatsappAccountSchema);

module.exports = WhatsAppAccount;
module.exports.PURPOSES = PURPOSES;
