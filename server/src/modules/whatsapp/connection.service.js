const env = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const AdminSettings = require('../admin/adminSettings.model');
const { getClientForAdmin } = require('./whatsapp.credentials');
const { toHttpError } = require('./whatsapp.service');

const CACHE_MS = 60 * 1000;
const cache = new Map(); // adminId -> { at, data }

const lower = (v) => (v ? String(v).toLowerCase() : null);

function toPhoneDTO(p, defaultId) {
  const quality = lower(p.quality_rating); // green | yellow | red | unknown
  const qualityRating = { green: 'high', yellow: 'medium', red: 'low' }[quality] || 'unknown';
  const metaStatus = String(p.status || '').toUpperCase();
  let status = 'connected';
  if (['DISCONNECTED', 'BANNED', 'DELETED', 'RESTRICTED', 'FLAGGED', 'RATE_LIMITED'].includes(metaStatus)) status = 'disconnected';
  else if (qualityRating === 'low' || qualityRating === 'medium' || ['PENDING', 'UNVERIFIED', 'MIGRATED'].includes(metaStatus)) status = 'degraded';
  return {
    id: p.id,
    phoneNumberId: p.id,
    displayNumber: p.display_phone_number || '',
    displayName: p.verified_name || '',
    qualityRating,
    status,
    metaStatus: metaStatus || null,
    nameStatus: p.name_status || null,
    codeVerification: p.code_verification_status || null,
    messagingTier: p.messaging_limit_tier || null,
    throughput: p.throughput?.level || null,
    platform: p.platform_type || null,
    isDefault: String(p.id) === String(defaultId),
  };
}

/**
 * Live state of the admin's WhatsApp connection, read from Meta:
 * account, numbers, webhook subscription, plus when our webhook last heard from Meta.
 * Problems are returned in `issues` instead of thrown, so the page can show them.
 */
async function getConnection(adminId, { fresh = false } = {}) {
  const key = String(adminId);
  const hit = cache.get(key);
  if (!fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.data;

  const settings = await AdminSettings.findOne({ admin: adminId }).lean();
  const base = {
    configured: Boolean(settings?.whatsappPhoneNumberId && settings?.metaAccessToken),
    phoneNumberId: settings?.whatsappPhoneNumberId || null,
    wabaId: settings?.whatsappBusinessAccountId || null,
    apiVersion: settings?.whatsappGraphApiVersion || env.whatsapp.graphApiVersion,
    lastWebhookAt: settings?.lastWebhookAt || null,
    checkedAt: new Date().toISOString(),
    businessAccount: null,
    phoneNumbers: [],
    sender: null,
    webhook: { subscribed: null, apps: [] },
    issues: [],
  };
  if (!base.configured) {
    base.issues.push('Add your Phone Number ID and access token in WhatsApp credentials.');
    return base;
  }

  let client;
  try {
    client = await getClientForAdmin(adminId);
  } catch (error) {
    base.issues.push(error.message);
    return base;
  }

  const describe = (error) => toHttpError(error).message;

  // The sending number works even without the account ID.
  try {
    const info = await client.getPhoneNumberInfo();
    base.sender = toPhoneDTO({ id: base.phoneNumberId, ...info }, base.phoneNumberId);
  } catch (error) {
    base.issues.push(`Sending number: ${describe(error)}`);
  }

  if (!base.wabaId) {
    base.issues.push('Add your WhatsApp Business Account ID to see all numbers, templates and the webhook subscription.');
  } else {
    const [account, numbers, apps] = await Promise.allSettled([
      client.getBusinessAccount(base.wabaId),
      client.listPhoneNumbers(base.wabaId),
      client.listSubscribedApps(base.wabaId),
    ]);
    if (account.status === 'fulfilled') {
      const a = account.value || {};
      base.businessAccount = {
        id: a.id || base.wabaId,
        name: a.name || '',
        reviewStatus: lower(a.account_review_status),
        verification: lower(a.business_verification_status),
        currency: a.currency || null,
      };
    } else base.issues.push(`Business account: ${describe(account.reason)}`);

    if (numbers.status === 'fulfilled') {
      base.phoneNumbers = numbers.value.map((p) => toPhoneDTO(p, base.phoneNumberId));
      if (base.phoneNumberId && !base.phoneNumbers.some((p) => p.isDefault)) {
        base.issues.push('The saved Phone Number ID is not in this WhatsApp Business Account. Templates from this account can’t be sent from it.');
      }
    } else base.issues.push(`Phone numbers: ${describe(numbers.reason)}`);

    if (apps.status === 'fulfilled') {
      base.webhook = {
        subscribed: apps.value.length > 0,
        apps: apps.value.map((x) => x.whatsapp_business_api_data?.name || x.name || x.id).filter(Boolean),
      };
    } else base.issues.push(`Webhook subscription: ${describe(apps.reason)}`);
  }

  // Prefer the richer row from the account list for the sending number.
  base.sender = base.phoneNumbers.find((p) => p.isDefault) || base.sender;
  cache.set(key, { at: Date.now(), data: base });
  return base;
}

/** Subscribes the token's app to the account's webhooks (Meta's "Subscribe webhooks"). */
async function subscribeWebhooks(adminId) {
  const settings = await AdminSettings.findOne({ admin: adminId }).select('whatsappBusinessAccountId').lean();
  if (!settings?.whatsappBusinessAccountId) throw new ApiError(400, 'Add your WhatsApp Business Account ID first.');
  const client = await getClientForAdmin(adminId);
  try {
    await client.subscribeApp(settings.whatsappBusinessAccountId);
  } catch (error) {
    throw toHttpError(error);
  }
  cache.delete(String(adminId));
  return getConnection(adminId, { fresh: true });
}

/** Called when credentials change so the next read is fresh. */
function forget(adminId) {
  cache.delete(String(adminId));
}

module.exports = { getConnection, subscribeWebhooks, forget };
