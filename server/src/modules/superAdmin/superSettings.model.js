const mongoose = require('mongoose');

const superSettingsSchema = new mongoose.Schema(
  {
    superAdmin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SuperAdmin',
      required: true,
      unique: true,
    },
    platformName: {
      type: String,
      default: 'WhatsApp Cloud Platform',
      trim: true,
    },
    supportEmail: {
      type: String,
      default: '',
      lowercase: true,
      trim: true,
    },
    defaultCurrency: {
      type: String,
      default: 'USD',
      uppercase: true,
      trim: true,
    },
    defaultTrialDays: {
      type: Number,
      default: 14,
      min: 0,
    },
    allowAdminRegistration: {
      type: Boolean,
      default: true,
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    webhookBaseUrl: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

const SuperSettings = mongoose.model('SuperSettings', superSettingsSchema);

module.exports = SuperSettings;
