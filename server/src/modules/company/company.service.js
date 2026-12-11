const crypto = require('crypto');
const mongoose = require('mongoose');
const env = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const { companyModels } = require('./company.models');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const digitsOf = (v) => String(v ?? '').replace(/\D/g, '');

const CLOSED_STATUSES = ['Completed', 'Cancelled'];
// Before a mechanic is on the way the customer may cancel from WhatsApp.
const DEFAULT_CANCELLABLE = ['Pending', 'Mechanic Assigned'];

/* ------------------------------------------------------------------ phones */

/** Company phone (any format) -> WhatsApp id (digits with country code), or null. */
function toWaId(phone) {
  let d = digitsOf(phone);
  if (!d) return null;
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) d = env.company.defaultCountryCode + d;
  return d.length >= 8 && d.length <= 15 ? d : null;
}

/**
 * Every way the company app might have stored this WhatsApp number, so a lookup
 * can use the phone index instead of a regex scan.
 */
function phoneVariants(waId) {
  const d = digitsOf(waId);
  if (!d) return [];
  const cc = env.company.defaultCountryCode;
  const local = d.startsWith(cc) && d.length - cc.length === 10 ? d.slice(cc.length) : d.slice(-10);
  return [...new Set([d, `+${d}`, local, `0${local}`, `${cc}${local}`, `+${cc}${local}`, `+${cc} ${local}`])];
}

/* ------------------------------------------------------------------- users */

function fullName(u) {
  return [u.firstName, u.lastName].filter(Boolean).join(' ').trim() || 'Customer';
}

function toUserDTO(u) {
  return {
    id: String(u._id),
    name: fullName(u),
    firstName: u.firstName || '',
    lastName: u.lastName || '',
    phone: u.phone || '',
    waId: toWaId(u.phone),
    email: u.email || null,
    city: u.city || null,
    state: u.state || null,
    pincode: u.pincode || null,
    address: u.address || null,
    accountType: u.accountType || 'personal',
    businessName: u.businessName || null,
    status: u.status || 'approved',
    phoneVerified: Boolean(u.phoneVerified),
    createdAt: u.createdAt || null,
  };
}

function userQuery({ search, city, status } = {}) {
  const query = {};
  const term = typeof search === 'string' ? search.trim().slice(0, 64) : '';
  if (term) {
    const rx = { $regex: escapeRegex(term), $options: 'i' };
    const digits = digitsOf(term);
    query.$or = [
      { firstName: rx },
      { lastName: rx },
      { email: rx },
      { businessName: rx },
      ...(digits.length >= 3 ? [{ phone: { $regex: escapeRegex(digits) } }] : []),
    ];
  }
  if (city) query.city = { $regex: `^${escapeRegex(String(city).trim())}$`, $options: 'i' };
  if (status) query.status = status;
  return query;
}

async function listUsers({ search, city, status, page = 1, limit = 25 } = {}) {
  const { User } = companyModels();
  const size = Math.min(Math.max(Number.parseInt(limit, 10) || 25, 1), 100);
  const current = Math.max(Number.parseInt(page, 10) || 1, 1);
  const query = userQuery({ search, city, status });

  const [rows, total] = await Promise.all([
    User.find(query)
      .select('firstName lastName phone email city state pincode address accountType businessName status phoneVerified createdAt')
      .sort({ createdAt: -1, _id: -1 })
      .skip((current - 1) * size)
      .limit(size)
      .lean(),
    User.countDocuments(query),
  ]);

  return { items: rows.map(toUserDTO), total, page: current, pages: Math.max(1, Math.ceil(total / size)), limit: size };
}

async function listCities() {
  const { User } = companyModels();
  const cities = await User.distinct('city');
  const seen = new Map();
  for (const c of cities) {
    const clean = typeof c === 'string' ? c.trim() : '';
    if (clean && !seen.has(clean.toLowerCase())) seen.set(clean.toLowerCase(), clean);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

async function getUser(userId) {
  if (!mongoose.isValidObjectId(userId)) throw new ApiError(404, 'Customer not found');
  const { User } = companyModels();
  const user = await User.findById(userId).lean();
  if (!user) throw new ApiError(404, 'Customer not found');
  return user;
}

/**
 * Resolves a broadcast audience to unique WhatsApp ids.
 *   { userIds: [...] }                        picked customers
 *   { all: true, search?, city?, exclude? }   everyone matching the filter
 */
async function resolveRecipients({ all, userIds, search, city, status, exclude } = {}) {
  const { User } = companyModels();
  let query;
  if (all) {
    query = userQuery({ search, city, status });
    const skip = (Array.isArray(exclude) ? exclude : []).filter((id) => mongoose.isValidObjectId(id));
    if (skip.length) query._id = { $nin: skip };
  } else {
    const ids = (Array.isArray(userIds) ? userIds : []).filter((id) => mongoose.isValidObjectId(id));
    if (ids.length === 0) return { recipients: [], skipped: 0 };
    query = { _id: { $in: ids } };
  }

  const rows = await User.find(query).select('firstName lastName phone').lean();
  const recipients = new Map();
  let skipped = 0;
  for (const u of rows) {
    const waId = toWaId(u.phone);
    if (!waId) skipped += 1;
    else if (!recipients.has(waId)) recipients.set(waId, { waId, name: fullName(u), userId: String(u._id) });
  }
  return { recipients: [...recipients.values()], skipped };
}

/** The company customer registered with this WhatsApp number, or null. */
async function findUserByWaId(waId) {
  const variants = phoneVariants(waId);
  if (!variants.length) return null;
  const { User } = companyModels();
  return User.findOne({ phone: { $in: variants } }).lean();
}

/* ------------------------------------------------------------------ orders */

function toOrderDTO(o) {
  return {
    id: String(o._id),
    orderId: o.orderId,
    status: o.status || 'Pending',
    brand: o.selectedBrand || '',
    model: o.modelName || o.selectedModel || '',
    services: o.services || [],
    serviceType: o.serviceType || null,
    preferredDate: o.preferredDate || null,
    preferredTime: o.preferredTime || null,
    address: o.address || '',
    city: o.city || '',
    estimatedTotal: o.estimatedCost?.total ?? null,
    total: o.total?.finalPayable || o.total?.total || null,
    paymentStatus: o.paymentStatus || null,
    createdAt: o.createdAt || null,
  };
}

function ownedBy(user) {
  return { $or: [{ userId: user._id }, { contactNo: { $in: phoneVariants(toWaId(user.phone)) } }] };
}

function startOfTodayIST() {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  return new Date(`${today}T00:00:00${env.company.timezoneOffset}`);
}

/**
 * Orders that belong to this customer.
 * scope: recent | upcoming | active | cancellable | completed
 */
async function listOrdersForUser(user, { scope = 'recent', limit = 5, cancellableStatuses } = {}) {
  const { Order } = companyModels();
  const query = { ...ownedBy(user) };
  let sort = { createdAt: -1 };

  if (scope === 'upcoming') {
    query.status = { $nin: CLOSED_STATUSES };
    query.preferredDate = { $gte: startOfTodayIST() };
    sort = { preferredDate: 1, createdAt: 1 };
  } else if (scope === 'active') {
    query.status = { $nin: CLOSED_STATUSES };
  } else if (scope === 'cancellable') {
    query.status = { $in: cancellableStatuses?.length ? cancellableStatuses : DEFAULT_CANCELLABLE };
  } else if (scope === 'completed') {
    query.status = 'Completed';
  }

  const size = Math.min(Math.max(Number(limit) || 5, 1), 20);
  const rows = await Order.find(query).sort(sort).limit(size).lean();
  return rows.map(toOrderDTO);
}

async function listOrdersByUserId(userId, opts) {
  const user = await getUser(userId);
  return listOrdersForUser(user, opts);
}

/** Order by its public orderId (or _id), only if it belongs to this customer. */
async function findOrderForUser(user, ref) {
  const { Order } = companyModels();
  const or = [{ orderId: String(ref) }];
  if (mongoose.isValidObjectId(ref)) or.push({ _id: ref });
  return Order.findOne({ $and: [ownedBy(user), { $or: or }] });
}

/* ---------------------------------------------------------------- catalog */

async function listBrands() {
  const { Brand } = companyModels();
  const rows = await Brand.find({}).select('brandName models').sort({ brandName: 1 }).lean();
  return rows.map((b) => ({ id: String(b._id), name: b.brandName, models: (b.models || []).map((m) => ({ id: String(m._id), name: m.name })) }));
}

async function listModels(brandName) {
  const { Brand } = companyModels();
  const brand = await Brand.findOne({ brandName: { $regex: `^${escapeRegex(String(brandName || '').trim())}$`, $options: 'i' } }).lean();
  if (!brand) return [];
  return (brand.models || []).map((m) => ({ id: String(m._id), name: m.name })).sort((a, b) => a.name.localeCompare(b.name));
}

async function listServices(brandName, modelName) {
  const { Service } = companyModels();
  const query = {};
  if (brandName) query.brandName = { $regex: `^${escapeRegex(String(brandName).trim())}$`, $options: 'i' };
  if (modelName) query.modelName = { $regex: `^${escapeRegex(String(modelName).trim())}$`, $options: 'i' };
  const rows = await Service.find(query).sort({ priority: 1, name: 1 }).limit(50).lean();
  return rows.map((s) => ({
    id: String(s._id),
    name: s.name,
    description: s.description || '',
    price: s.price ?? null,
    estimatedMinutes: s.estimatedMinutes ?? null,
  }));
}

/** "08:00" -> "08:00 AM" (the format the company app stores on orders). */
function to12h(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return String(hhmm);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

function dateFromISO(ymd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(ymd))) return null;
  const d = new Date(`${ymd}T00:00:00${env.company.timezoneOffset}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Active slots for a date, with full slots removed. */
async function listSlots(ymd) {
  const { BookingSlot, Order } = companyModels();
  const slots = await BookingSlot.find({ isActive: { $ne: false } }).sort({ startTime: 1 }).lean();
  const day = dateFromISO(ymd);

  let booked = new Map();
  if (day) {
    const next = new Date(day.getTime() + 24 * 60 * 60 * 1000);
    const counts = await Order.aggregate([
      { $match: { preferredDate: { $gte: day, $lt: next }, status: { $ne: 'Cancelled' } } },
      { $group: { _id: '$preferredTime', n: { $sum: 1 } } },
    ]);
    booked = new Map(counts.map((c) => [c._id, c.n]));
  }

  // Skip slots already over for today.
  const nowIST = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour12: false }).slice(0, 5);
  const todayYmd = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  return slots
    .filter((s) => !(ymd === todayYmd && s.startTime <= nowIST))
    .map((s) => {
      const value = to12h(s.startTime);
      const range = s.endTime ? `${value} - ${to12h(s.endTime)}` : value;
      return { id: String(s._id), value, label: s.label ? `${range} (${s.label})` : range, full: s.maxBookings ? (booked.get(value) || 0) >= s.maxBookings : false };
    })
    .filter((s) => !s.full);
}

/* ------------------------------------------------------------------ writes */

function assertWritesEnabled() {
  if (!env.company.writesEnabled) {
    throw new ApiError(
      403,
      'Writing to the company database is turned off. Set EXTERNAL_DB_WRITES_ENABLED=true on the server to let flows create or cancel orders.'
    );
  }
}

function newOrderId() {
  const ymd = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).replace(/-/g, '').slice(2);
  return `${env.company.orderIdPrefix}${ymd}${crypto.randomInt(0, 1e6).toString().padStart(6, '0')}`;
}

const REQUIRED_ORDER_FIELDS = {
  selectedBrand: 'bike brand',
  selectedModel: 'bike model',
  cc: 'engine cc',
  services: 'service',
  preferredDate: 'date',
  preferredTime: 'time slot',
  address: 'address',
  city: 'city',
};

/**
 * Creates a booking in the company database for a verified customer, so it
 * shows up in their app. `input` fields come from the flow's variables.
 */
async function createOrder(user, input) {
  assertWritesEnabled();
  const { Order, Service } = companyModels();

  const services = (Array.isArray(input.services) ? input.services : [input.services])
    .map((s) => (typeof s === 'string' ? s.trim() : s))
    .filter(Boolean);
  const serviceIds = (input.serviceIds || []).filter((id) => mongoose.isValidObjectId(id));

  const doc = {
    userId: user._id,
    name: String(input.name || fullName(user)).trim(),
    email: input.email || user.email || undefined,
    contactNo: user.phone,
    city: String(input.city || user.city || '').trim().toUpperCase(),
    address: String(input.address || user.address || '').trim(),
    selectedBrand: String(input.selectedBrand || '').trim(),
    selectedModel: String(input.selectedModel || '').trim(),
    modelName: String(input.modelName || input.selectedModel || '').trim(),
    cc: String(input.cc || '').trim(),
    bs: input.bs ? String(input.bs).trim() : undefined,
    services: services.map(String),
    serviceType: input.serviceType === 'Emergency Repair' ? 'Emergency Repair' : 'Schedule Repair',
    preferredDate: input.preferredDate instanceof Date ? input.preferredDate : dateFromISO(input.preferredDate),
    preferredTime: String(input.preferredTime || '').trim(),
    issues: String(input.issues || '').trim(),
    status: 'Pending',
    paymentStatus: 'unpaid',
    amountPaid: 0,
    balanceDue: 0,
    rescheduleCount: 0,
    // Not part of the company schema; lets the company team see where a booking came from.
    bookedVia: 'whatsapp',
  };

  const missing = Object.entries(REQUIRED_ORDER_FIELDS)
    .filter(([k]) => (k === 'services' ? doc.services.length === 0 : !doc[k]))
    .map(([, label]) => label);
  if (missing.length) throw new ApiError(400, `Missing ${missing.join(', ')}`);

  if (serviceIds.length) {
    const priced = await Service.find({ _id: { $in: serviceIds } }).lean();
    if (priced.length) {
      const items = priced.map((s) => ({ serviceId: s._id, name: s.name, price: s.price || 0, estimatedMinutes: s.estimatedMinutes || 0 }));
      const total = items.reduce((sum, i) => sum + i.price, 0);
      doc.estimatedCost = {
        total,
        estimatedMinutes: items.reduce((sum, i) => sum + i.estimatedMinutes, 0),
        items,
        isEstimate: true,
        calculatedAt: new Date(),
      };
      doc.estimatedBudget = String(total);
    }
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const order = await Order.create({ ...doc, orderId: newOrderId() });
      return toOrderDTO(order.toObject());
    } catch (error) {
      if (error.code !== 11000 || attempt === 2) throw error;
    }
  }
  return null;
}

async function cancelOrder(user, orderRef, { reason, allowedStatuses } = {}) {
  assertWritesEnabled();
  const order = await findOrderForUser(user, orderRef);
  if (!order) throw new ApiError(404, 'Order not found for this customer');
  const allowed = allowedStatuses?.length ? allowedStatuses : DEFAULT_CANCELLABLE;
  if (!allowed.includes(order.status)) {
    throw new ApiError(409, `Order ${order.orderId} is "${order.status}" and can no longer be cancelled here`);
  }
  order.status = 'Cancelled';
  order.cancelledAt = new Date();
  order.cancellationReason = String(reason || 'Cancelled on WhatsApp').slice(0, 500);
  order.cancelledBy = { role: 'user', id: user._id, name: fullName(user) };
  await order.save();
  return toOrderDTO(order.toObject());
}

/* ------------------------------------------------------- company leads */

const LEAD_STATUSES = ['new', 'called', 'interested', 'follow_up', 'booked', 'not_interested', 'not_reachable', 'completed', 'direct_booking'];

function toCompanyLeadDTO(l) {
  const remarks = Array.isArray(l.remarks) ? l.remarks : [];
  return {
    id: String(l._id),
    name: l.customer?.name || '',
    phone: l.customer?.phone || '',
    waId: toWaId(l.customer?.phone),
    email: l.customer?.email || l.email || null,
    vehicle: {
      brand: l.vehicle?.brand || '',
      model: l.vehicle?.model || '',
      registrationNumber: l.vehicle?.registrationNumber || '',
    },
    address: l.location?.address || '',
    city: l.location?.city || '',
    source: l.source || 'other',
    serviceInterest: l.serviceInterest || [],
    status: l.status || 'new',
    leadBy: l.leadBy || '',
    followUp: l.followUp?.date || l.followUp?.note ? { date: l.followUp.date || null, note: l.followUp.note || '' } : null,
    remarks: remarks.slice(-5).reverse().map((r) => ({ text: r.text || '', at: r.createdAt || null })),
    createdAt: l.createdAt || null,
  };
}

function companyLeadQuery({ search, status, city, source } = {}) {
  const q = { isDeleted: { $ne: true } };
  const term = typeof search === 'string' ? search.trim().slice(0, 64) : '';
  if (term) {
    const rx = { $regex: escapeRegex(term), $options: 'i' };
    const digits = digitsOf(term);
    q.$or = [
      { 'customer.name': rx },
      { 'vehicle.brand': rx },
      { 'vehicle.model': rx },
      { 'vehicle.registrationNumber': rx },
      { 'location.city': rx },
      { leadBy: rx },
      ...(digits.length >= 3 ? [{ 'customer.phone': { $regex: escapeRegex(digits) } }] : []),
    ];
  }
  if (status && LEAD_STATUSES.includes(status)) q.status = status;
  if (city) q['location.city'] = { $regex: `^${escapeRegex(String(city).trim())}$`, $options: 'i' };
  if (source) q.source = String(source).slice(0, 60);
  return q;
}

async function listCompanyLeads({ search, status, city, source, page = 1, limit = 25 } = {}) {
  const { CompanyLead } = companyModels();
  const size = Math.min(Math.max(Number.parseInt(limit, 10) || 25, 1), 100);
  const p = Math.max(Number.parseInt(page, 10) || 1, 1);
  const q = companyLeadQuery({ search, status, city, source });
  const [items, total] = await Promise.all([
    CompanyLead.find(q).sort({ createdAt: -1, _id: -1 }).skip((p - 1) * size).limit(size).lean(),
    CompanyLead.countDocuments(q),
  ]);
  return { items: items.map(toCompanyLeadDTO), total, page: p, pages: Math.max(1, Math.ceil(total / size)), limit: size };
}

/** Values in use, for filters. */
async function companyLeadFacets() {
  const { CompanyLead } = companyModels();
  const live = { isDeleted: { $ne: true } };
  const [cities, sources, total] = await Promise.all([
    CompanyLead.distinct('location.city', live),
    CompanyLead.distinct('source', live),
    CompanyLead.countDocuments(live),
  ]);
  const clean = (list) => [...new Set(list.filter(Boolean).map((x) => String(x).trim()))].sort((a, b) => a.localeCompare(b));
  return { statuses: LEAD_STATUSES, cities: clean(cities), sources: clean(sources), total };
}

/** Company leads for a broadcast. selection: { ids } or { all, search?, status?, city?, source?, exclude? } */
async function resolveCompanyLeadRecipients(selection = {}) {
  const { CompanyLead } = companyModels();
  let q;
  if (selection.all) {
    q = companyLeadQuery(selection);
    const skip = (Array.isArray(selection.exclude) ? selection.exclude : []).filter((id) => mongoose.isValidObjectId(id));
    if (skip.length) q._id = { $nin: skip };
  } else {
    const ids = (Array.isArray(selection.ids) ? selection.ids : []).filter((id) => mongoose.isValidObjectId(id));
    if (!ids.length) return { recipients: [], skipped: 0 };
    q = { _id: { $in: ids }, isDeleted: { $ne: true } };
  }
  const rows = await CompanyLead.find(q).select('customer').lean();
  const recipients = [];
  let skipped = 0;
  for (const l of rows) {
    const waId = toWaId(l.customer?.phone);
    if (waId) recipients.push({ waId, name: l.customer?.name || '' });
    else skipped += 1;
  }
  return { recipients, skipped };
}

module.exports = {
  LEAD_STATUSES,
  listCompanyLeads,
  companyLeadFacets,
  resolveCompanyLeadRecipients,
  toWaId,
  phoneVariants,
  fullName,
  toUserDTO,
  toOrderDTO,
  listUsers,
  listCities,
  getUser,
  resolveRecipients,
  findUserByWaId,
  listOrdersForUser,
  listOrdersByUserId,
  findOrderForUser,
  listBrands,
  listModels,
  listServices,
  listSlots,
  to12h,
  createOrder,
  cancelOrder,
  DEFAULT_CANCELLABLE,
  CLOSED_STATUSES,
};
