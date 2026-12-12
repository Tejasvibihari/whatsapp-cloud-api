const mongoose = require('mongoose');

const END_REASONS = ['completed', 'expired', 'handoff', 'restarted', 'failed', 'too_many_retries', 'not_registered', 'flow_changed'];

/**
 * One customer's walk through a flow. While `status` is active the next
 * inbound message is treated as the answer to `awaiting`.
 */
const flowSessionSchema = new mongoose.Schema(
  {
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
    // The WhatsApp account (number) this belongs to. See accounts/account.model.js.
    account: { type: mongoose.Schema.Types.ObjectId, ref: 'WhatsAppAccount', default: null },
    flow: { type: mongoose.Schema.Types.ObjectId, ref: 'Flow', required: true },
    waId: { type: String, required: true },
    status: { type: String, enum: ['active', 'ended'], default: 'active' },
    endReason: { type: String, enum: [...END_REASONS, null], default: null },
    language: { type: String, default: null },
    currentNodeId: { type: String, default: null },
    // What the customer is expected to answer: the node and, for dynamic lists, the options shown.
    awaiting: { type: mongoose.Schema.Types.Mixed, default: null },
    vars: { type: mongoose.Schema.Types.Mixed, default: {} },
    // Last steps, newest last, for debugging from the flow page.
    trail: {
      type: [
        new mongoose.Schema(
          { nodeId: String, type: { type: String }, at: Date, note: String },
          { _id: false }
        ),
      ],
      default: [],
    },
    expiresAt: { type: Date, required: true },
    endedAt: { type: Date, default: null },
  },
  { timestamps: true, minimize: false }
);

flowSessionSchema.index({ admin: 1, account: 1, waId: 1, status: 1 });
flowSessionSchema.index({ flow: 1, createdAt: -1 });
// Keep finished sessions for 90 days.
flowSessionSchema.index({ endedAt: 1 }, { expireAfterSeconds: 90 * 24 * 3600, partialFilterExpression: { status: 'ended' } });

module.exports = mongoose.model('FlowSession', flowSessionSchema);
module.exports.END_REASONS = END_REASONS;
