const mongoose = require('mongoose');

/**
 * A scope says whose data a request works on:
 *   admin        the logged-in admin
 *   meta         the selected Meta account (App + Messaging Account + token)
 *   account      the selected phone number of that Meta account
 *   metaNumbers  ids of every number of that Meta account
 *
 * Chats, messages and bot sessions follow the number (own(scope)).
 * Broadcast and flow lists show the whole Meta account (ownMeta(scope)),
 * each item saying which number it uses.
 *
 * `account` / `meta` are null when nothing is connected yet.
 */
const toId = (v) => (v instanceof mongoose.Types.ObjectId ? v : new mongoose.Types.ObjectId(String(v)));

function makeScope(admin, account, meta = null, metaNumbers = null) {
  const acc = account ? toId(account) : null;
  return {
    admin: toId(admin),
    account: acc,
    meta: meta ? toId(meta) : null,
    metaNumbers: metaNumbers ? metaNumbers.map(toId) : acc ? [acc] : [],
  };
}

/** Mongo filter for the selected number. Values are ObjectIds, so it works in aggregations too. */
const own = (scope) => ({ admin: scope.admin, account: scope.account });

/** Mongo filter for every number of the selected Meta account. */
const ownMeta = (scope) => ({ admin: scope.admin, account: { $in: scope.metaNumbers } });

/**
 * The same scope but sending from another number of the selected Meta account
 * (e.g. the "Send from" choice of a broadcast). No id keeps the selected number;
 * an id that isn't a number of that Meta account gives null.
 */
function withNumber(scope, numberId) {
  if (!numberId) return scope;
  const hit = scope.metaNumbers.find((n) => String(n) === String(numberId));
  return hit ? { ...scope, account: hit } : null;
}

/** Stable string key, e.g. for in-memory maps and locks. */
const scopeKey = (scope) => `${scope.admin}:${scope.account || 'none'}`;

module.exports = { makeScope, own, ownMeta, withNumber, scopeKey, toId };
