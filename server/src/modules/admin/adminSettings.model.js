const mongoose = require('mongoose');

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
    timezone: {
      type: String,
      default: 'UTC',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

const AdminSettings = mongoose.model('AdminSettings', adminSettingsSchema);

module.exports = AdminSettings;
