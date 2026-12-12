const env = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const WhatsAppAccount = require('../accounts/account.model');
const MetaAccount = require('../accounts/metaAccount.model');
const { clientForMeta, getMeta } = require('./whatsapp.credentials');
const { toHttpError } = require('./whatsapp.service');
const { scopeKey } = require('../accounts/scope');

const CACHE_MS = 60 * 1000;
const cache = new Map(); // scope key -> { at, data }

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
 * Live state of the selected WhatsApp account, read from Meta:
 * business account, numbers, webhook subscription, plus when our webhook last heard from Meta.
 * Problems are returned in `issues` instead of thrown, so the page can show them.
 */
async function getConnection(scope, { fresh = false } = {}) {
  const key = scopeKey(scope);
  const hit = cache.get(key);
  if (!fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.data;

  const settings = scope.account ? await WhatsAppAccount.findOne({ _id: scope.account, admin: scope.admin }) : null;
  const meta = settings?.metaAccount ? await MetaAccount.findOne({ _id: settings.metaAccount, admin: scope.admin }) : null;
  const base = {
    accountId: settings ? String(settings._id) : null,
    accountName: settings ? settings.name || settings.displayNumber || null : null,
    metaAccountId: meta ? String(meta._id) : null,
    metaAccountName: meta?.name || null,
    configured: Boolean(settings?.phoneNumberId && meta?.accessToken),
    phoneNumberId: settings?.phoneNumberId || null,
    wabaId: meta?.wabaId || null,
    apiVersion: meta?.graphApiVersion || env.whatsapp.graphApiVersion,
    lastWebhookAt: settings?.lastWebhookAt || meta?.lastWebhookAt || null,
    checkedAt: new Date().toISOString(),
    businessAccount: null,
    phoneNumbers: [],
    sender: null,
    webhook: { subscribed: null, apps: [] },
    issues: [],
  };
  if (!base.configured) {
    base.issues.push(
      settings
        ? `Add the access token of "${meta?.name || 'this Meta account'}" in Settings → WhatsApp accounts.`
        : 'Connect a Meta account in Settings → WhatsApp accounts.'
    );
    return base;
  }

  let client;
  try {
    client = clientForMeta(meta, settings.phoneNumberId);
  } catch (error) {
    base.issues.push(error.message);
    return base;
  }

  const describe = (error) => toHttpError(error).message;

  // The sending number works even without the account ID.
  try {
    const info = await client.getPhoneNumberInfo();
    base.sender = toPhoneDTO({ id: base.phoneNumberId, ...info }, base.phoneNumberId);
    if ((info.display_phone_number && info.display_phone_number !== settings.displayNumber) || (info.verified_name && info.verified_name !== settings.verifiedName)) {
      await WhatsAppAccount.updateOne(
        { _id: settings._id },
        { $set: { displayNumber: info.display_phone_number || settings.displayNumber, verifiedName: info.verified_name || settings.verifiedName } }
      ).catch(() => {});
    }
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
async function subscribeWebhooks(scope) {
  const meta = await getMeta(scope);
  if (!meta.wabaId) throw new ApiError(400, 'Add the Messaging Account ID of this Meta account first.');
  const client = clientForMeta(meta);
  try {
    await client.subscribeApp(meta.wabaId);
  } catch (error) {
    throw toHttpError(error);
  }
  cache.delete(scopeKey(scope));
  return getConnection(scope, { fresh: true });
}

/** Called when credentials change so the next read is fresh. */
function forget(scope) {
  if (scope?.account) cache.delete(scopeKey(scope));
  else cache.clear();
}

module.exports = { getConnection, subscribeWebhooks, forget };
