const ApiError = require('../../utils/ApiError');
const { decrypt } = require('../../utils/crypto');
const { WhatsAppClient } = require('../../integrations/whatsapp');
const WhatsAppAccount = require('../accounts/account.model');
const MetaAccount = require('../accounts/metaAccount.model');

function decryptToken(meta) {
  if (!meta?.accessToken) {
    throw new ApiError(400, `Add the access token of "${meta?.name || 'this Meta account'}" in Settings → WhatsApp accounts.`);
  }
  try {
    return decrypt(meta.accessToken);
  } catch {
    throw new ApiError(500, `The saved access token of "${meta.name || 'this Meta account'}" could not be decrypted. Please save the token again.`);
  }
}

/**
 * WhatsAppClient for a Meta account. `phoneNumberId` picks the sending number;
 * account-level calls (templates, numbers, webhooks) work with any of them.
 */
function clientForMeta(meta, phoneNumberId) {
  if (!meta) throw new ApiError(404, 'This Meta account no longer exists. Pick another one at the top of the page.');
  return new WhatsAppClient({
    phoneNumberId: phoneNumberId || meta.wabaId,
    accessToken: decryptToken(meta),
    ...(meta.graphApiVersion && { apiVersion: meta.graphApiVersion }),
  });
}

/** The selected phone number (WhatsAppAccount) of a scope. */
async function getAccount(scope) {
  if (!scope?.account) {
    throw new ApiError(400, 'No WhatsApp number is connected yet. Add a Meta account in Settings → WhatsApp accounts.');
  }
  const account = await WhatsAppAccount.findOne({ _id: scope.account, admin: scope.admin });
  if (!account) throw new ApiError(404, 'This WhatsApp number no longer exists. Pick another one at the top of the page.');
  return account;
}

/** The Meta account of a scope (or of a number document). */
async function getMeta(scopeOrNumber) {
  const id = scopeOrNumber?.meta ?? scopeOrNumber?.metaAccount;
  if (!id) throw new ApiError(400, 'No Meta account is connected yet. Add one in Settings → WhatsApp accounts.');
  const meta = await MetaAccount.findOne({ _id: id, admin: scopeOrNumber.admin });
  if (!meta) throw new ApiError(404, 'This Meta account no longer exists. Pick another one at the top of the page.');
  return meta;
}

/** Ready client for a phone number document (loads its Meta account). */
async function clientForAccount(account) {
  if (!account) throw new ApiError(404, 'This WhatsApp number no longer exists.');
  return clientForMeta(await getMeta(account), account.phoneNumberId);
}

/**
 * Client sending from the scope's selected number. Every feature (chat,
 * broadcasts, bot, templates) talks to WhatsApp through this.
 *
 *   const client = await getClient(req.scope);
 */
async function getClient(scope) {
  return clientForAccount(await getAccount(scope));
}

module.exports = { getClient, getAccount, getMeta, clientForAccount, clientForMeta };
