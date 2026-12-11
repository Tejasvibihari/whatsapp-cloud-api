const mongoose = require('mongoose');

/**
 * A lead: someone the team wants to reach on WhatsApp who is not (yet) a
 * registered customer in the company database. Added by hand or imported
 * from Excel / CSV. Stored in this project's database only.
 */
const leadSchema = new mongoose.Schema(
  {
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
    name: { type: String, default: '', trim: true, maxlength: 120 },
    // WhatsApp id: digits with country code. One lead per number.
    waId: { type: String, required: true },
    // The number as it was typed or imported.
    phone: { type: String, default: '', trim: true, maxlength: 40 },
    email: { type: String, default: '', trim: true, lowercase: true, maxlength: 200 },
    city: { type: String, default: '', trim: true, maxlength: 80 },
    tags: { type: [String], default: [] },
    notes: { type: String, default: '', trim: true, maxlength: 1000 },
    source: { type: String, enum: ['import', 'manual'], default: 'manual' },
    // Opted-out leads stay in the list but never receive broadcasts.
    optedOut: { type: Boolean, default: false },
    importBatch: { type: String, default: null },
    createdBy: { type: String, default: '' },
  },
  { timestamps: true }
);

leadSchema.index({ admin: 1, waId: 1 }, { unique: true });
leadSchema.index({ admin: 1, createdAt: -1 });
leadSchema.index({ admin: 1, tags: 1 });

module.exports = mongoose.model('Lead', leadSchema);
