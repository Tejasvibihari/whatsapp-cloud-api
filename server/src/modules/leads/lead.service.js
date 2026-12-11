const crypto = require('crypto');
const mongoose = require('mongoose');
const ApiError = require('../../utils/ApiError');
const { toWaId } = require('../company/company.service');
const Lead = require('./lead.model');

const MAX_IMPORT_ROWS = 10000;
const MAX_PAGE = 100;

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const digitsOf = (v) => String(v ?? '').replace(/\D/g, '');
const str = (v, max) => (v == null ? '' : String(v).trim().slice(0, max));
const editorName = (user) => user?.name || user?.email || 'Admin';
const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** "a, b; c" or ["a","b"] -> clean unique lowercase tags. */
function parseTags(input) {
  const list = Array.isArray(input) ? input : String(input ?? '').split(/[,;|]/);
  const out = new Set();
  for (const t of list) {
    const tag = String(t ?? '').trim().toLowerCase().replace(/\s+/g, '-').slice(0, 40);
    if (tag) out.add(tag);
  }
  return [...out].slice(0, 20);
}

function toLeadDTO(l) {
  return {
    id: String(l._id),
    name: l.name || '',
    phone: l.phone || '',
    waId: l.waId,
    email: l.email || null,
    city: l.city || null,
    tags: l.tags || [],
    notes: l.notes || '',
    source: l.source,
    optedOut: Boolean(l.optedOut),
    createdBy: l.createdBy || '',
    createdAt: l.createdAt,
    updatedAt: l.updatedAt,
  };
}

function assertId(id) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Lead not found');
}

function leadQuery(adminId, { search, tag, city, source, optedOut } = {}) {
  const q = { admin: adminId };
  const term = typeof search === 'string' ? search.trim().slice(0, 64) : '';
  if (term) {
    const rx = { $regex: escapeRegex(term), $options: 'i' };
    const digits = digitsOf(term);
    q.$or = [{ name: rx }, { email: rx }, { city: rx }, ...(digits.length >= 3 ? [{ waId: { $regex: escapeRegex(digits) } }] : [])];
  }
  if (tag) q.tags = String(tag).toLowerCase();
  if (city) q.city = { $regex: `^${escapeRegex(String(city).trim())}$`, $options: 'i' };
  if (source === 'import' || source === 'manual') q.source = source;
  if (optedOut === true || optedOut === 'true') q.optedOut = true;
  if (optedOut === false || optedOut === 'false') q.optedOut = false;
  return q;
}

/** Validates one lead's fields. Returns { lead } or { error }. */
function cleanLead(input) {
  const phone = str(input.phone, 40);
  if (!phone) return { error: 'Phone number is missing' };
  const waId = toWaId(phone);
  if (!waId) return { error: `"${phone}" is not a valid phone number` };
  const email = str(input.email, 200).toLowerCase();
  if (email && !EMAIL_RX.test(email)) return { error: `"${email}" is not a valid email` };
  return {
    lead: {
      name: str(input.name, 120),
      phone,
      waId,
      email,
      city: str(input.city, 80),
      tags: parseTags(input.tags),
      notes: str(input.notes, 1000),
    },
  };
}

/* ----------------------------------------------------------------- reading */

async function listLeads(adminId, { search, tag, city, source, optedOut, page = 1, limit = 25 } = {}) {
  const size = Math.min(Math.max(Number.parseInt(limit, 10) || 25, 1), MAX_PAGE);
  const p = Math.max(Number.parseInt(page, 10) || 1, 1);
  const q = leadQuery(adminId, { search, tag, city, source, optedOut });
  const [items, total] = await Promise.all([
    Lead.find(q).sort({ createdAt: -1, _id: -1 }).skip((p - 1) * size).limit(size).lean(),
    Lead.countDocuments(q),
  ]);
  return { items: items.map(toLeadDTO), total, page: p, pages: Math.max(1, Math.ceil(total / size)), limit: size };
}

/** Tags and cities in use, for filters. */
async function listFacets(adminId) {
  const [tags, cities, total] = await Promise.all([
    Lead.distinct('tags', { admin: adminId }),
    Lead.distinct('city', { admin: adminId }),
    Lead.countDocuments({ admin: adminId }),
  ]);
  return { tags: tags.filter(Boolean).sort(), cities: cities.filter(Boolean).sort((a, b) => a.localeCompare(b)), total };
}

/* ----------------------------------------------------------------- writing */

async function createLead(adminId, body, user) {
  const { lead, error } = cleanLead(body || {});
  if (error) throw new ApiError(400, error);
  try {
    const doc = await Lead.create({ ...lead, admin: adminId, source: 'manual', createdBy: editorName(user) });
    return toLeadDTO(doc);
  } catch (e) {
    if (e.code === 11000) throw new ApiError(409, `+${lead.waId} is already in your leads.`);
    throw e;
  }
}

async function updateLead(adminId, id, body) {
  assertId(id);
  const existing = await Lead.findOne({ _id: id, admin: adminId });
  if (!existing) throw new ApiError(404, 'Lead not found');
  const merged = {
    name: body.name ?? existing.name,
    phone: body.phone ?? existing.phone,
    email: body.email ?? existing.email,
    city: body.city ?? existing.city,
    tags: body.tags ?? existing.tags,
    notes: body.notes ?? existing.notes,
  };
  const { lead, error } = cleanLead(merged);
  if (error) throw new ApiError(400, error);
  Object.assign(existing, lead);
  if (typeof body.optedOut === 'boolean') existing.optedOut = body.optedOut;
  try {
    await existing.save();
  } catch (e) {
    if (e.code === 11000) throw new ApiError(409, `+${lead.waId} is already another lead.`);
    throw e;
  }
  return toLeadDTO(existing);
}

async function deleteLeads(adminId, ids) {
  const valid = (Array.isArray(ids) ? ids : [ids]).filter((id) => mongoose.isValidObjectId(id));
  if (valid.length === 0) throw new ApiError(400, 'Choose leads to delete.');
  const { deletedCount } = await Lead.deleteMany({ admin: adminId, _id: { $in: valid } });
  return { deleted: deletedCount };
}

/** Adds tags to many leads at once. */
async function tagLeads(adminId, ids, tags) {
  const valid = (Array.isArray(ids) ? ids : []).filter((id) => mongoose.isValidObjectId(id));
  const clean = parseTags(tags);
  if (!valid.length || !clean.length) throw new ApiError(400, 'Choose leads and at least one tag.');
  const { modifiedCount } = await Lead.updateMany({ admin: adminId, _id: { $in: valid } }, { $addToSet: { tags: { $each: clean } } });
  return { updated: modifiedCount };
}

/**
 * Imports rows parsed from an Excel / CSV file.
 *  rows: [{ name, phone, email, city, tags, notes }]
 *  tags: extra tags added to every imported lead
 *  updateExisting: numbers already saved get the new name / email / city (tags are added, never removed)
 * → { created, updated, unchanged, invalid: [{ row, reason }], duplicatesInFile }
 */
async function importLeads(adminId, { rows, tags, updateExisting = false } = {}, user) {
  if (!Array.isArray(rows) || rows.length === 0) throw new ApiError(400, 'The file has no rows to import.');
  if (rows.length > MAX_IMPORT_ROWS) throw new ApiError(400, `Import at most ${MAX_IMPORT_ROWS.toLocaleString('en-IN')} rows at a time.`);

  const extraTags = parseTags(tags);
  const batch = crypto.randomUUID();
  const invalid = [];
  const byWaId = new Map();
  let duplicatesInFile = 0;

  rows.forEach((row, i) => {
    const { lead, error } = cleanLead(row && typeof row === 'object' ? row : {});
    if (error) {
      invalid.push({ row: Number(row?.__row) || i + 2, reason: error });
      return;
    }
    lead.tags = [...new Set([...lead.tags, ...extraTags])].slice(0, 20);
    if (byWaId.has(lead.waId)) duplicatesInFile += 1;
    byWaId.set(lead.waId, lead); // last row for a number wins
  });

  const now = new Date();
  const createdBy = editorName(user);
  const ops = [...byWaId.values()].map((lead) => {
    const { waId, tags: leadTags, ...fields } = lead;
    const onInsert = { admin: adminId, waId, source: 'import', importBatch: batch, createdBy, optedOut: false };
    if (updateExisting) {
      // Only non-empty cells overwrite what is saved; tags are added, never removed.
      // Mongoose sets createdAt / updatedAt.
      const set = {};
      for (const [k, v] of Object.entries(fields)) if (v) set[k] = v;
      const update = { $setOnInsert: onInsert, ...(Object.keys(set).length && { $set: set }), ...(leadTags.length && { $addToSet: { tags: { $each: leadTags } } }) };
      return { updateOne: { filter: { admin: adminId, waId }, update, upsert: true } };
    }
    // Insert only: leads already saved are left exactly as they are.
    const update = { $setOnInsert: { ...onInsert, ...fields, tags: leadTags, createdAt: now, updatedAt: now } };
    return { updateOne: { filter: { admin: adminId, waId }, update, upsert: true, timestamps: false } };
  });

  let created = 0;
  let matched = 0;
  for (let i = 0; i < ops.length; i += 1000) {
    const res = await Lead.bulkWrite(ops.slice(i, i + 1000), { ordered: false });
    created += res.upsertedCount;
    matched += res.matchedCount;
  }
  return {
    total: rows.length,
    created,
    // Numbers that were already saved: refreshed with the file's data, or left as they were.
    updated: updateExisting ? matched : 0,
    alreadySaved: updateExisting ? 0 : matched,
    duplicatesInFile,
    invalid: invalid.slice(0, 200),
    invalidCount: invalid.length,
  };
}

/* --------------------------------------------------------------- broadcast */

/**
 * Leads for a broadcast. Opted-out leads are always left out.
 * selection: { ids } or { all: true, search?, tag?, city?, exclude? }
 * → { recipients: [{ waId, name }], skipped }
 */
async function resolveRecipients(adminId, selection = {}) {
  let q;
  if (selection.all) {
    q = leadQuery(adminId, { search: selection.search, tag: selection.tag, city: selection.city, optedOut: false });
    const skip = (Array.isArray(selection.exclude) ? selection.exclude : []).filter((id) => mongoose.isValidObjectId(id));
    if (skip.length) q._id = { $nin: skip };
  } else {
    const ids = (Array.isArray(selection.ids) ? selection.ids : []).filter((id) => mongoose.isValidObjectId(id));
    if (!ids.length) return { recipients: [], skipped: 0 };
    q = { admin: adminId, _id: { $in: ids }, optedOut: false };
  }
  const rows = await Lead.find(q).select('waId name').lean();
  return { recipients: rows.map((r) => ({ waId: r.waId, name: r.name || '' })), skipped: 0 };
}

module.exports = {
  parseTags,
  toLeadDTO,
  listLeads,
  listFacets,
  createLead,
  updateLead,
  deleteLeads,
  tagLeads,
  importLeads,
  resolveRecipients,
  MAX_IMPORT_ROWS,
};
