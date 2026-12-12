const mongoose = require('mongoose');
const ApiError = require('../../utils/ApiError');
const { encrypt } = require('../../utils/crypto');
const env = require('../../config/env');
const { WhatsAppApiError } = require('../../integrations/whatsapp');
const WhatsAppAccount = require('./account.model');
const { PURPOSES } = require('./account.model');
const MetaAccount = require('./metaAccount.model');
const AdminSettings = require('../admin/adminSettings.model');
const WhatsAppMessage = require('../whatsapp/whatsappMessage.model');
const Conversation = require('../conversations/conversation.model');
const Flow = require('../flows/flow.model');
const FlowSession = require('../flows/flowSession.model');
const Campaign = require('../campaigns/campaign.model');
const { clientForMeta } = require('../whatsapp/whatsapp.credentials');
const connectionService = require('../whatsapp/connection.service');

const MAX_META_ACCOUNTS = 20;
const SCOPED_MODELS = [WhatsAppMessage, Conversation, Flow, FlowSession, Campaign];
const ID = /^\d{5,25}$/;

/* ------------------------------------------------------------------ helpers */

/** Meta errors -> HTTP errors with a hint about which field is probably wrong. */
function metaError(error, what) {
  if (!(error instanceof WhatsAppApiError)) return error;
  if (error.isAuthError) return new ApiError(422, `Meta rejected the access token while ${what}. Check that it is valid and has whatsapp_business_management and whatsapp_business_messaging permissions.`);
  if (error.code === 100) return new ApiError(422, `Meta could not find that ID while ${what}. Check the Messaging Account ID (WhatsApp Business Account ID). ${error.message}`);
  return new ApiError(error.retryable ? 502 : 422, `Meta returned an error while ${what}: ${error.message}`);
}

function cleanMetaInput(body, { creating }) {
  const out = {};
  const errors = [];
  if (body.name !== undefined) out.name = String(body.name ?? '').trim().slice(0, 80);
  for (const [field, label, required] of [
    ['appId', 'Meta App ID', creating],
    ['wabaId', 'Messaging Account ID', creating],
  ]) {
    if (body[field] === undefined && !required) continue;
    const v = String(body[field] ?? '').trim();
    if (required && !v) errors.push(`${label} is required`);
    else if (v && !ID.test(v)) errors.push(`${label} must contain only digits`);
    out[field] = v;
  }
  if (body.graphApiVersion !== undefined) {
    const v = String(body.graphApiVersion || '').trim() || env.whatsapp.graphApiVersion;
    if (!/^v\d+\.\d+$/.test(v)) errors.push('Graph API version must look like v21.0');
    out.graphApiVersion = v;
  }
  if (body.webhookVerifyToken !== undefined) {
    const v = String(body.webhookVerifyToken ?? '').trim();
    if (v && !/^[A-Za-z0-9_-]{8,100}$/.test(v)) errors.push('Webhook verify token must be 8-100 letters, numbers, "-" or "_"');
    out.webhookVerifyToken = v;
  }
  // Write-only secrets: leave out (or "") to keep, null to remove.
  for (const field of ['accessToken', 'appSecret']) {
    const v = body[field];
    if (v === undefined) continue;
    if (v === null) out[field] = '';
    else if (typeof v === 'string' && v.trim()) {
      if (/\s/.test(v.trim())) errors.push(`${field === 'accessToken' ? 'Access token' : 'App secret'} cannot contain spaces`);
      else out[field] = encrypt(v.trim());
    }
  }
  if (creating && !out.accessToken) errors.push('Access token is required');
  if (errors.length) throw new ApiError(400, errors[0], errors);
  return out;
}

const toDTO = (meta, numbers) => ({
  ...meta.toJSON(),
  numbers: numbers
    .filter((n) => String(n.metaAccount) === String(meta._id))
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || String(a.displayNumber).localeCompare(String(b.displayNumber)))
    .map((n) => n.toJSON()),
});

/* ------------------------------------------------------------------- reads */

/** Every Meta account of the admin, each with its phone numbers. */
async function listMetaAccounts(adminId) {
  await ensureMigrated(adminId);
  const [metas, numbers] = await Promise.all([
    MetaAccount.find({ admin: adminId }).sort({ isDefault: -1, createdAt: 1 }),
    WhatsAppAccount.find({ admin: adminId }),
  ]);
  return metas.map((m) => toDTO(m, numbers));
}

async function findMeta(adminId, id) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Meta account not found');
  const meta = await MetaAccount.findOne({ _id: id, admin: adminId });
  if (!meta) throw new ApiError(404, 'Meta account not found');
  return meta;
}

async function findNumber(adminId, id) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Phone number not found');
  const number = await WhatsAppAccount.findOne({ _id: id, admin: adminId });
  if (!number) throw new ApiError(404, 'Phone number not found');
  return number;
}

async function metaDTO(adminId, meta) {
  const numbers = await WhatsAppAccount.find({ admin: adminId, metaAccount: meta._id });
  return toDTO(meta, numbers);
}

/**
 * What a request works on: the requested Meta account (or the default one),
 * and the requested number if it belongs to it (or that account's default).
 * → { meta, number, metaNumbers } (lean docs; null when nothing is connected)
 */
async function resolveSelection(adminId, { metaId, numberId } = {}) {
  await ensureMigrated(adminId);
  let meta = null;
  if (metaId && mongoose.isValidObjectId(metaId)) meta = await MetaAccount.findOne({ _id: metaId, admin: adminId }).lean();
  // A number alone also picks its Meta account (e.g. a link to a chat).
  if (!meta && numberId && mongoose.isValidObjectId(numberId)) {
    const n = await WhatsAppAccount.findOne({ _id: numberId, admin: adminId }).select('metaAccount').lean();
    if (n?.metaAccount) meta = await MetaAccount.findOne({ _id: n.metaAccount, admin: adminId }).lean();
  }
  if (!meta) meta = await MetaAccount.findOne({ admin: adminId }).sort({ isDefault: -1, createdAt: 1 }).lean();
  if (!meta) return { meta: null, number: null, metaNumbers: [] };

  const numbers = await WhatsAppAccount.find({ admin: adminId, metaAccount: meta._id }).sort({ isDefault: -1, createdAt: 1 }).lean();
  const number = numbers.find((n) => String(n._id) === String(numberId)) ?? numbers.find((n) => n.isDefault) ?? numbers[0] ?? null;
  return { meta, number, metaNumbers: numbers.map((n) => n._id) };
}

/* ----------------------------------------------------------- Meta accounts */

/**
 * Connects a Meta account: checks the token against the Messaging Account,
 * then reads its phone numbers. Nothing is saved when Meta refuses.
 */
async function connectMetaAccount(adminId, body) {
  await ensureMigrated(adminId);
  if ((await MetaAccount.countDocuments({ admin: adminId })) >= MAX_META_ACCOUNTS) {
    throw new ApiError(400, `You can connect up to ${MAX_META_ACCOUNTS} Meta accounts.`);
  }
  const data = cleanMetaInput(body, { creating: true });
  if (await MetaAccount.exists({ admin: adminId, wabaId: data.wabaId })) {
    throw new ApiError(409, 'This Messaging Account is already connected. Edit it instead.');
  }

  const draft = new MetaAccount({ ...data, admin: adminId });
  const client = clientForMeta(draft);
  let business;
  try {
    business = await client.getBusinessAccount(data.wabaId);
  } catch (error) {
    throw metaError(error, 'reading the Messaging Account');
  }
  if (!draft.name) draft.name = business?.name || `Meta account ${data.wabaId.slice(-4)}`;
  draft.isDefault = !(await MetaAccount.exists({ admin: adminId }));
  await draft.save();

  try {
    await syncNumbers(adminId, draft._id);
  } catch (error) {
    await draft.deleteOne();
    throw error;
  }
  return metaDTO(adminId, draft);
}

async function updateMetaAccount(adminId, id, body) {
  const meta = await findMeta(adminId, id);
  const data = cleanMetaInput(body, { creating: false });
  if (data.wabaId !== undefined && data.wabaId !== meta.wabaId) {
    const hasNumbers = await WhatsAppAccount.exists({ admin: adminId, metaAccount: meta._id, onMeta: true });
    if (meta.wabaId && hasNumbers) {
      throw new ApiError(400, 'The Messaging Account ID can’t be changed once its numbers are connected. Add it as a new Meta account instead.');
    }
  }
  if (data.name === '') delete data.name; // blank keeps the current name
  Object.assign(meta, data);
  try {
    await meta.save();
  } catch (error) {
    if (error.code === 11000) throw new ApiError(409, 'That Messaging Account is already connected.');
    throw error;
  }
  connectionService.forget();
  return metaDTO(adminId, meta);
}

/**
 * Reads the Messaging Account's numbers from Meta and saves them. New numbers
 * are added, existing ones refreshed, numbers Meta no longer lists are marked.
 */
async function syncNumbers(adminId, id) {
  const meta = await findMeta(adminId, id);
  if (!meta.wabaId) throw new ApiError(400, 'Add the Messaging Account ID first.');
  const client = clientForMeta(meta);
  let remote;
  try {
    remote = await client.listPhoneNumbers(meta.wabaId);
  } catch (error) {
    throw metaError(error, 'reading the phone numbers');
  }
  if (remote.length === 0) throw new ApiError(422, 'Meta lists no phone numbers on this Messaging Account. Add one in WhatsApp Manager first.');

  const conflicts = [];
  for (const p of remote) {
    const fields = {
      displayNumber: p.display_phone_number || '',
      verifiedName: p.verified_name || '',
      qualityRating: p.quality_rating || null,
      metaStatus: p.status || null,
      nameStatus: p.name_status || null,
      codeVerification: p.code_verification_status || null,
      messagingTier: p.messaging_limit_tier || null,
      onMeta: true,
    };
    const owner = await WhatsAppAccount.findOne({ phoneNumberId: String(p.id) }).select('admin').lean();
    if (owner && String(owner.admin) !== String(adminId)) {
      conflicts.push(fields.displayNumber || p.id);
      continue;
    }
    // Atomic: two syncs at once (e.g. startup + a click) must not create the number twice.
    try {
      await WhatsAppAccount.updateOne(
        { phoneNumberId: String(p.id), admin: adminId },
        { $set: { ...fields, metaAccount: meta._id }, $setOnInsert: { admin: adminId, phoneNumberId: String(p.id) } },
        { upsert: true }
      );
    } catch (error) {
      if (error.code !== 11000) throw error; // lost the race: the other sync created it
    }
  }
  const listed = remote.map((p) => String(p.id));
  await WhatsAppAccount.updateMany({ admin: adminId, metaAccount: meta._id, phoneNumberId: { $nin: listed } }, { $set: { onMeta: false } });

  // Every Meta account has one default number.
  const numbers = await WhatsAppAccount.find({ admin: adminId, metaAccount: meta._id }).sort({ isDefault: -1, onMeta: -1, createdAt: 1 });
  if (numbers.length && !numbers.some((n) => n.isDefault)) {
    numbers[0].isDefault = true;
    await numbers[0].save();
  }
  // Chats / flows made before anything was connected go to the first number.
  const target = numbers.find((n) => n.isDefault) ?? numbers[0];
  if (target) await adoptUnassigned(adminId, target._id);

  // Replace a placeholder name with the business name on Meta.
  if (!meta.name || /^Meta account \d{4}$/.test(meta.name)) {
    try {
      const business = await client.getBusinessAccount(meta.wabaId);
      if (business?.name) meta.name = business.name;
    } catch {
      // Keep the placeholder; the numbers are what matters.
    }
  }
  meta.lastSyncedAt = new Date();
  await meta.save();
  connectionService.forget();
  return { ...(await metaDTO(adminId, meta)), conflicts };
}

async function setDefaultMeta(adminId, id) {
  const meta = await findMeta(adminId, id);
  await MetaAccount.updateMany({ admin: adminId, _id: { $ne: meta._id } }, { $set: { isDefault: false } });
  meta.isDefault = true;
  await meta.save();
  return metaDTO(adminId, meta);
}

/** Business details + webhook subscription, read live from Meta for the settings card. */
async function metaHealth(adminId, id) {
  const meta = await findMeta(adminId, id);
  const client = clientForMeta(meta);
  const [business, apps] = await Promise.allSettled([client.getBusinessAccount(meta.wabaId), client.listSubscribedApps(meta.wabaId)]);
  const issues = [];
  if (business.status === 'rejected') issues.push(metaError(business.reason, 'reading the Messaging Account').message);
  if (apps.status === 'rejected') issues.push(metaError(apps.reason, 'reading the webhook subscription').message);
  const b = business.status === 'fulfilled' ? business.value || {} : null;
  return {
    id: String(meta._id),
    business: b && {
      id: b.id || meta.wabaId,
      name: b.name || '',
      reviewStatus: b.account_review_status ? String(b.account_review_status).toLowerCase() : null,
      verification: b.business_verification_status ? String(b.business_verification_status).toLowerCase() : null,
    },
    webhook: apps.status === 'fulfilled'
      ? { subscribed: apps.value.length > 0, apps: apps.value.map((x) => x.whatsapp_business_api_data?.name || x.name || x.id).filter(Boolean) }
      : { subscribed: null, apps: [] },
    lastWebhookAt: meta.lastWebhookAt,
    checkedAt: new Date().toISOString(),
    issues,
  };
}

/** Meta's "Subscribe webhooks": the token's app starts receiving this account's events. */
async function subscribeWebhooks(adminId, id) {
  const meta = await findMeta(adminId, id);
  try {
    await clientForMeta(meta).subscribeApp(meta.wabaId);
  } catch (error) {
    throw metaError(error, 'subscribing the webhooks');
  }
  connectionService.forget();
  return metaHealth(adminId, id);
}

/**
 * Disconnects a Meta account and its numbers. Chats, flows and broadcasts stay
 * in the database (hidden) unless `purge`, so re-adding can't lose history.
 */
async function deleteMetaAccount(adminId, id, { purge = false } = {}) {
  const meta = await findMeta(adminId, id);
  const numbers = await WhatsAppAccount.find({ admin: adminId, metaAccount: meta._id }).select('_id').lean();
  const ids = numbers.map((n) => n._id);
  if (purge) {
    await Promise.all(SCOPED_MODELS.map((Model) => Model.deleteMany({ admin: adminId, account: { $in: ids } })));
  } else {
    await Flow.updateMany({ admin: adminId, account: { $in: ids }, status: 'active' }, { $set: { status: 'paused' } });
  }
  await WhatsAppAccount.deleteMany({ admin: adminId, metaAccount: meta._id });
  await meta.deleteOne();
  if (meta.isDefault) {
    const next = await MetaAccount.findOne({ admin: adminId }).sort({ createdAt: 1 });
    if (next) {
      next.isDefault = true;
      await next.save();
    }
  }
  connectionService.forget();
  return { id: String(meta._id) };
}

/* ------------------------------------------------------------------ numbers */

/** Label / purpose of a number. */
async function updateNumber(adminId, id, body) {
  const number = await findNumber(adminId, id);
  if (body.name !== undefined) number.name = String(body.name ?? '').trim().slice(0, 60);
  if (body.purpose !== undefined) {
    if (!PURPOSES.includes(body.purpose)) throw new ApiError(400, `Purpose must be one of: ${PURPOSES.join(', ')}`);
    number.purpose = body.purpose;
  }
  await number.save();
  return number;
}

async function setDefaultNumber(adminId, id) {
  const number = await findNumber(adminId, id);
  await WhatsAppAccount.updateMany({ admin: adminId, metaAccount: number.metaAccount, _id: { $ne: number._id } }, { $set: { isDefault: false } });
  number.isDefault = true;
  await number.save();
  return number;
}

/** Saves what Meta says about a number (from connection checks). */
async function rememberPhoneInfo(accountId, { displayNumber, verifiedName }) {
  const $set = {};
  if (displayNumber) $set.displayNumber = displayNumber;
  if (verifiedName) $set.verifiedName = verifiedName;
  if (Object.keys($set).length) await WhatsAppAccount.updateOne({ _id: accountId }, { $set }).catch(() => {});
}

/* --------------------------------------------------------------- migration */

async function adoptUnassigned(adminId, accountId) {
  const filter = { admin: adminId, account: null };
  await Promise.all(SCOPED_MODELS.map((Model) => Model.updateMany(filter, { $set: { account: accountId } })));
}

const migrated = new Set();

/**
 * Older data: credentials on AdminSettings (first version) or on each number
 * (second version). Both become Meta accounts the first time an admin is seen.
 */
async function ensureMigrated(adminId) {
  const key = String(adminId);
  if (migrated.has(key)) return;

  // v1: AdminSettings credentials, no numbers at all.
  if (!(await WhatsAppAccount.exists({ admin: adminId }))) {
    const s = await AdminSettings.findOne({ admin: adminId }).lean();
    if (s && (s.whatsappPhoneNumberId || s.metaAccessToken)) {
      try {
        await WhatsAppAccount.create({
          admin: adminId,
          name: '',
          phoneNumberId: s.whatsappPhoneNumberId || '',
          wabaId: s.whatsappBusinessAccountId || '',
          graphApiVersion: s.whatsappGraphApiVersion || '',
          accessToken: s.metaAccessToken || '',
          webhookVerifyToken: s.webhookVerifyToken || '',
          lastWebhookAt: s.lastWebhookAt || null,
          isDefault: true,
        });
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }
  }

  // v2: numbers carrying their own credentials -> one Meta account per Messaging Account (or token).
  const legacy = await WhatsAppAccount.find({ admin: adminId, metaAccount: null }).sort({ isDefault: -1, createdAt: 1 });
  const hadMeta = await MetaAccount.exists({ admin: adminId });
  for (const n of legacy) {
    let meta = n.wabaId ? await MetaAccount.findOne({ admin: adminId, wabaId: n.wabaId }) : null;
    if (!meta) {
      meta = await MetaAccount.create({
        admin: adminId,
        name: '',
        wabaId: n.wabaId || '',
        graphApiVersion: n.graphApiVersion || env.whatsapp.graphApiVersion,
        accessToken: n.accessToken || '',
        webhookVerifyToken: n.webhookVerifyToken || '',
        lastWebhookAt: n.lastWebhookAt || null,
        isDefault: !hadMeta && !(await MetaAccount.exists({ admin: adminId })),
      });
      meta.name = `Meta account ${String(meta.wabaId || n.phoneNumberId).slice(-4)}`;
      await meta.save();
    }
    const firstInMeta = !(await WhatsAppAccount.exists({ admin: adminId, metaAccount: meta._id }));
    n.metaAccount = meta._id;
    n.isDefault = firstInMeta;
    if (n.name === 'Main number') n.name = '';
    n.accessToken = '';
    await n.save();
  }

  const def = await WhatsAppAccount.findOne({ admin: adminId }).sort({ isDefault: -1, createdAt: 1 });
  if (def) await adoptUnassigned(adminId, def._id);
  migrated.add(key);
}

/** Startup: migrate everyone, so webhooks route even before the admin opens the dashboard. */
async function migrateAll() {
  await migrateIndexes();
  const fromSettings = await AdminSettings.find({ $or: [{ whatsappPhoneNumberId: { $gt: '' } }, { metaAccessToken: { $gt: '' } }] })
    .select('admin')
    .lean();
  const fromNumbers = await WhatsAppAccount.distinct('admin', { metaAccount: null });
  const withData = await Conversation.distinct('admin', { account: null });
  const admins = new Set([...fromSettings.map((s) => String(s.admin)), ...fromNumbers.map(String), ...withData.map(String)]);
  for (const adminId of admins) {
    try {
      await ensureMigrated(adminId);
    } catch (error) {
      console.warn(`[accounts] migration for admin ${adminId} failed: ${error.message}`);
    }
  }
  // Migrated accounts have never been synced: read their other numbers and names in the background.
  const unsynced = await MetaAccount.find({ lastSyncedAt: null, wabaId: { $gt: '' }, accessToken: { $gt: '' } }).select('admin').lean();
  for (const m of unsynced) {
    syncNumbers(m.admin, m._id).catch((error) => console.warn(`[accounts] first sync of Meta account ${m._id} failed: ${error.message}`));
  }
}

/** Drops indexes from older versions that block several numbers / accounts. */
async function migrateIndexes() {
  for (const [Model, name] of [
    [Conversation, 'admin_1_waId_1'],
    [WhatsAppAccount, 'webhookVerifyToken_1'],
  ]) {
    try {
      await Model.collection.dropIndex(name);
      console.log(`[accounts] dropped old index ${name}`);
    } catch {
      // Already gone (or the collection doesn't exist yet).
    }
  }
  await Conversation.syncIndexes().catch((error) => console.warn('[accounts] conversation index sync:', error.message));
}

module.exports = {
  listMetaAccounts,
  findMeta,
  findNumber,
  resolveSelection,
  connectMetaAccount,
  updateMetaAccount,
  syncNumbers,
  setDefaultMeta,
  metaHealth,
  subscribeWebhooks,
  deleteMetaAccount,
  updateNumber,
  setDefaultNumber,
  rememberPhoneInfo,
  ensureMigrated,
  migrateAll,
};
