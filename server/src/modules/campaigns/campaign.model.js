const mongoose = require('mongoose');

const STATUSES = ['draft', 'scheduled', 'sending', 'completed', 'failed'];

/**
 * A broadcast: one approved template sent to an audience. The messages
 * themselves are WhatsAppMessage rows sharing `batchId`, so delivery and read
 * counts come from their statuses (kept up to date by the webhook).
 */
const campaignSchema = new mongoose.Schema(
  {
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true, index: true },
    // The WhatsApp account (number) this belongs to. See accounts/account.model.js.
    account: { type: mongoose.Schema.Types.ObjectId, ref: 'WhatsAppAccount', default: null },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    template: {
      name: { type: String, required: true },
      language: { type: String, required: true },
      category: { type: String, default: '' },
      header: { type: String, default: null },
      body: { type: String, default: '' },
      footer: { type: String, default: null },
      buttons: { type: [String], default: [] },
    },
    // One entry per body variable {{1}}..{{n}}: fixed text, or the customer's name with a fallback.
    variables: {
      type: [new mongoose.Schema({ kind: { type: String, enum: ['text', 'name', 'first_name'], default: 'text' }, value: { type: String, default: '' } }, { _id: false })],
      default: [],
    },
    // Any mix of: company customers, leads (saved in this project), inbox contacts.
    audience: {
      label: { type: String, default: '' },
      sources: { type: [String], default: [] },
      // { company?: { userIds } | { all, search, city, exclude },
      //   companyLeads?: { ids } | { all, search, status, city, source, exclude },
      //   leads?:   { ids }     | { all, search, tag, city, exclude },
      //   contacts?: { days } }
      selection: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
    status: { type: String, enum: STATUSES, default: 'draft' },
    // Audience size when the campaign was created; replaced by the real count once it starts.
    recipients: { type: Number, default: 0 },
    skipped: { type: Number, default: 0 },
    batchId: { type: String, default: null },
    scheduledAt: { type: Date, default: null },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    failureReason: { type: String, default: null },
    createdBy: { type: String, default: '' },
  },
  { timestamps: true }
);

campaignSchema.index({ admin: 1, account: 1, createdAt: -1 });
campaignSchema.index({ status: 1, scheduledAt: 1 });

module.exports = mongoose.model('Campaign', campaignSchema);
module.exports.STATUSES = STATUSES;
