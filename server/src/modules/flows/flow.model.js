const mongoose = require('mongoose');

const STATUSES = ['draft', 'active', 'paused'];

/**
 * A chatbot flow drawn on the canvas: nodes (steps) joined by edges.
 * Each node has output handles (e.g. one per button); an edge joins an output
 * handle to the next node. The "start" node holds the trigger.
 */
const nodeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    type: { type: String, required: true },
    position: { x: { type: Number, default: 0 }, y: { type: Number, default: 0 } },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false, minimize: false }
);

const edgeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    source: { type: String, required: true },
    sourceHandle: { type: String, default: 'next' },
    target: { type: String, required: true },
  },
  { _id: false }
);

const flowSchema = new mongoose.Schema(
  {
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true, index: true },
    // The WhatsApp account (number) this belongs to. See accounts/account.model.js.
    account: { type: mongoose.Schema.Types.ObjectId, ref: 'WhatsAppAccount', default: null },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 500 },
    status: { type: String, enum: STATUSES, default: 'draft' },
    // Copied from the start node on save, so inbound messages can be matched without reading every graph.
    trigger: {
      type: { type: String, enum: ['keyword', 'any'], default: 'keyword' },
      keywords: { type: [String], default: [] },
      match: { type: String, enum: ['exact', 'contains'], default: 'exact' },
    },
    // First language is the default. Nodes keep other languages in data.i18n[lang].
    languages: { type: [String], default: ['en'] },
    settings: {
      sessionTimeoutMinutes: { type: Number, default: 30, min: 2, max: 1440 },
      maxRetries: { type: Number, default: 2, min: 0, max: 10 },
      invalidReplyText: { type: String, default: 'Please choose one of the options above.' },
      notRegisteredText: {
        type: String,
        default:
          'We could not find an account registered with this WhatsApp number. Please message us from the number you use to log in to our app.',
      },
      endText: { type: String, default: '' },
    },
    nodes: { type: [nodeSchema], default: [] },
    edges: { type: [edgeSchema], default: [] },
    stats: {
      runs: { type: Number, default: 0 },
      completed: { type: Number, default: 0 },
      lastRunAt: { type: Date, default: null },
    },
    updatedBy: { type: String, default: '' },
  },
  { timestamps: true, minimize: false }
);

flowSchema.index({ admin: 1, account: 1, status: 1 });

module.exports = mongoose.model('Flow', flowSchema);
module.exports.STATUSES = STATUSES;
