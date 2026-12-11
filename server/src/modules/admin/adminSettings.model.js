const mongoose = require('mongoose');
const { decrypt } = require('../../utils/crypto');

const adminSettingsSchema = new mongoose.Schema(
  {
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
      unique: true,
    },
    whatsappPhoneNumberId: {
      type: String,
      default: '',
      trim: true,
    },
    whatsappBusinessAccountId: {
      type: String,
      default: '',
      trim: true,
    },
    whatsappGraphApiVersion: {
      type: String,
      default: 'v21.0',
      trim: true,
      match: [/^v\d+\.\d+$/, 'Graph API version must look like v21.0'],
    },
    metaAccessToken: {
      type: String,
      default: '',
      trim: true,
    },
    webhookVerifyToken: {
      type: String,
      default: '',
      trim: true,
    },
    autoReplyEnabled: {
      type: Boolean,
      default: false,
    },
    autoReplyMessage: {
      type: String,
      default: '',
      trim: true,
    },
    // When a webhook event for this number last reached the server.
    lastWebhookAt: {
      type: Date,
      default: null,
    },
    timezone: {
      type: String,
      default: 'UTC',
      trim: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      // The access token never leaves the server. The dashboard only learns
      // whether one is saved and its last 4 characters.
      transform(doc, ret) {
        const stored = ret.metaAccessToken;
        delete ret.metaAccessToken;
        ret.hasMetaAccessToken = Boolean(stored);
        ret.metaAccessTokenLast4 = '';
        if (stored) {
          try {
            ret.metaAccessTokenLast4 = decrypt(stored).slice(-4);
          } catch {
            ret.metaAccessTokenLast4 = '';
          }
        }
        return ret;
      },
    },
  }
);

const AdminSettings = mongoose.model('AdminSettings', adminSettingsSchema);

module.exports = AdminSettings;
