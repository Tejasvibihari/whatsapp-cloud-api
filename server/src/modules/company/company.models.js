const mongoose = require('mongoose');
const ApiError = require('../../utils/ApiError');
const { getExternalDb } = require('../../config/externalDb');

/**
 * Models for the company (website / app) database, bound to the external
 * connection. The full schemas live in "External Company Models" (ESM, owned by
 * the company app); these mirror only the fields this platform reads or writes.
 *
 * `strict: false` keeps every field the company app stores when a document is
 * loaded and saved, so this platform never strips data it does not know about.
 */
const { Schema } = mongoose;
const { ObjectId, Mixed } = Schema.Types;
const loose = { strict: false, timestamps: true };

const schemas = {
  User: [
    new Schema(
      {
        firstName: String,
        lastName: String,
        phone: String,
        email: String,
        phoneVerified: Boolean,
        accountType: String,
        businessName: String,
        address: String,
        city: String,
        state: String,
        pincode: String,
        status: String,
        referralCode: String,
      },
      loose
    ),
    'users',
  ],
  Order: [
    new Schema(
      {
        orderId: String,
        userId: ObjectId,
        name: String,
        email: String,
        contactNo: String,
        city: String,
        address: String,
        selectedBrand: String,
        selectedModel: String,
        modelName: String,
        cc: String,
        bs: String,
        services: [String],
        serviceType: String,
        otherService: String,
        preferredDate: Date,
        preferredTime: String,
        estimatedBudget: String,
        estimatedCost: Mixed,
        issues: String,
        status: String,
        paymentStatus: String,
        total: Mixed,
        cancellationReason: String,
        cancelledAt: Date,
        cancelledBy: Mixed,
      },
      loose
    ),
    'orders',
  ],
  Brand: [new Schema({ brandName: String, models: [{ name: String }] }, loose), 'brands'],
  Service: [
    new Schema(
      {
        brand: ObjectId,
        brandName: String,
        model: ObjectId,
        modelName: String,
        name: String,
        description: String,
        price: Number,
        priority: Number,
        estimatedMinutes: Number,
      },
      loose
    ),
    'services',
  ],
  BookingSlot: [
    new Schema(
      { startTime: String, endTime: String, label: String, isActive: Boolean, maxBookings: Number },
      loose
    ),
    'bookingslots',
  ],
  BikeProfile: [new Schema({ user: ObjectId, brand: String, model: String, cc: Number, bs: String }, loose), 'bikeprofiles'],
  // Leads the company team records in its admin panel (read-only here).
  CompanyLead: [
    new Schema(
      {
        customer: { name: String, phone: String },
        vehicle: { brand: String, model: String, registrationNumber: String },
        location: { address: String, city: String },
        source: String,
        serviceInterest: [String],
        status: String,
        remarks: [{ text: String, createdAt: Date }],
        leadBy: String,
        followUp: { date: Date, note: String },
        isDeleted: Boolean,
      },
      loose
    ),
    'leads',
  ],
};

const cache = new WeakMap();

/** Returns the company models, or throws 503 when the external database is not connected. */
function companyModels() {
  const conn = getExternalDb();
  if (!conn || conn.readyState !== 1) {
    throw new ApiError(503, 'The company database is not connected. Check EXTERNAL_DB_URI and the server logs.');
  }
  if (!cache.has(conn)) {
    const models = {};
    for (const [name, [schema, collection]] of Object.entries(schemas)) {
      models[name] = conn.models[name] || conn.model(name, schema, collection);
    }
    cache.set(conn, models);
  }
  return cache.get(conn);
}

function isCompanyDbReady() {
  const conn = getExternalDb();
  return Boolean(conn && conn.readyState === 1);
}

module.exports = { companyModels, isCompanyDbReady };
