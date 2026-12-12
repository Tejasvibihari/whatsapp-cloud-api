const mongoose = require('mongoose');
const { decrypt } = require('../../utils/crypto');

const last4 = (stored) => {
  if (!stored) return '';
  try {
    return decrypt(stored).slice(-4);
  } catch {
    return '';
  }
};

/**
 * One Meta WhatsApp Business setup: the Meta app, the Messaging (WhatsApp
 * Business) Account and the access token that works for all its numbers.
 * Its phone numbers are WhatsAppAccount documents (see account.model.js),
 * read from Meta with "Sync numbers".
 *
 * Each Meta account has its own webhook: verify token, optional app secret
 * (for signature checks) and callback URL /api/v1/webhooks/whatsapp/<id>.
 */
const metaAccountSchema = new mongoose.Schema(
  {
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true, index: true },
    // Shown in the switcher; filled from the business name on Meta when left empty.
    name: { type: String, default: '', trim: true, maxlength: 80 },
    appId: { type: String, default: '', trim: true },
    // Messaging Account ID (WhatsApp Business Account). Required when connecting from the dashboard.
    wabaId: { type: String, default: '', trim: true },
    graphApiVersion: {
      type: String,
      default: 'v21.0',
      trim: true,
      match: [/^v\d+\.\d+$/, 'Graph API version must look like v21.0'],
    },
    // Encrypted at rest; never returned by the API.
    accessToken: { type: String, default: '' },
    appSecret: { type: String, default: '' },
    webhookVerifyToken: { type: String, default: '', trim: true },
    lastWebhookAt: { type: Date, default: null },
    lastSyncedAt: { type: Date, default: null },
    isDefault: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = String(ret._id);
        ret.hasAccessToken = Boolean(ret.accessToken);
        ret.accessTokenLast4 = last4(ret.accessToken);
        ret.hasAppSecret = Boolean(ret.appSecret);
        delete ret.accessToken;
        delete ret.appSecret;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// A Messaging Account can be connected once per admin.
metaAccountSchema.index({ admin: 1, wabaId: 1 }, { unique: true, partialFilterExpression: { wabaId: { $type: 'string', $gt: '' } } });
metaAccountSchema.index({ wabaId: 1 });
metaAccountSchema.index({ webhookVerifyToken: 1 }, { sparse: true });

module.exports = mongoose.model('MetaAccount', metaAccountSchema);
