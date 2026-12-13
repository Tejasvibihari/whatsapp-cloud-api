const ApiError = require('../../utils/ApiError');
const Plan = require('./plan.model');

function toSlug(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeFeatures(features) {
  if (!Array.isArray(features)) return [];
  return features.map((f) => String(f || '').trim()).filter(Boolean);
}

async function listPublicPlans() {
  return Plan.find({ isActive: true }).sort({ sortOrder: 1, price: 1 });
}

async function listAllPlans() {
  return Plan.find({}).sort({ sortOrder: 1, price: 1 });
}

async function createPlan(superAdminId, body) {
  const name = String(body.name || '').trim();
  if (!name) throw new ApiError(400, 'Plan name is required');

  const slug = toSlug(body.slug || name);
  if (!slug) throw new ApiError(400, 'Valid plan name is required');

  const existing = await Plan.findOne({ slug });
  if (existing) throw new ApiError(409, `A plan with slug "${slug}" already exists`);

  const price = Number(body.price);
  const durationDays = Number(body.durationDays);
  if (!Number.isFinite(price) || price < 0) {
    throw new ApiError(400, 'Price must be a non-negative number');
  }
  if (!Number.isInteger(durationDays) || durationDays < 1) {
    throw new ApiError(400, 'Duration (days) must be at least 1');
  }

  return Plan.create({
    name,
    slug,
    billingCycle: body.billingCycle || 'custom',
    durationDays,
    price,
    currency: String(body.currency || 'INR').trim().toUpperCase(),
    pricePerMonthDisplay: String(body.pricePerMonthDisplay || '').trim(),
    badge: String(body.badge || '').trim(),
    description: String(body.description || '').trim(),
    features: normalizeFeatures(body.features),
    isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
    sortOrder: Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : 10,
    createdBy: superAdminId,
  });
}

async function updatePlan(planId, body) {
  const plan = await Plan.findById(planId);
  if (!plan) throw new ApiError(404, 'Plan not found');

  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (!name) throw new ApiError(400, 'Plan name cannot be empty');
    plan.name = name;
  }
  if (body.billingCycle !== undefined) plan.billingCycle = body.billingCycle;
  if (body.durationDays !== undefined) {
    const d = Number(body.durationDays);
    if (!Number.isInteger(d) || d < 1) throw new ApiError(400, 'Duration must be at least 1 day');
    plan.durationDays = d;
  }
  if (body.price !== undefined) {
    const p = Number(body.price);
    if (!Number.isFinite(p) || p < 0) throw new ApiError(400, 'Price must be non-negative');
    plan.price = p;
  }
  if (body.currency !== undefined) plan.currency = String(body.currency).trim().toUpperCase();
  if (body.pricePerMonthDisplay !== undefined) plan.pricePerMonthDisplay = String(body.pricePerMonthDisplay).trim();
  if (body.badge !== undefined) plan.badge = String(body.badge).trim();
  if (body.description !== undefined) plan.description = String(body.description).trim();
  if (body.features !== undefined) plan.features = normalizeFeatures(body.features);
  if (body.isActive !== undefined) plan.isActive = Boolean(body.isActive);
  if (body.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder))) {
    plan.sortOrder = Number(body.sortOrder);
  }

  await plan.save();
  return plan;
}

async function deletePlan(planId) {
  const plan = await Plan.findByIdAndDelete(planId);
  if (!plan) throw new ApiError(404, 'Plan not found');
}

module.exports = {
  listPublicPlans,
  listAllPlans,
  createPlan,
  updatePlan,
  deletePlan,
};
