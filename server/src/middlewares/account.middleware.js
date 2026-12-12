const { resolveSelection } = require('../modules/accounts/account.service');
const { makeScope } = require('../modules/accounts/scope');

const header = (req, name, query) => req.get(name) || (typeof req.query[query] === 'string' ? req.query[query] : null);

/**
 * Picks the Meta account and phone number a request works on, after
 * authenticateAdmin. The dashboard sends the ones selected in the top bar as
 * `X-Meta-Account-Id` and `X-Account-Id` (the number). Missing or foreign ids
 * fall back to the defaults.
 *
 * Sets req.meta, req.account (lean docs or null) and req.scope.
 */
async function withAccount(req, res, next) {
  try {
    const { meta, number, metaNumbers } = await resolveSelection(req.user._id, {
      metaId: header(req, 'x-meta-account-id', 'metaAccountId'),
      numberId: header(req, 'x-account-id', 'accountId'),
    });
    req.meta = meta;
    req.account = number;
    req.scope = makeScope(req.user._id, number?._id, meta?._id, metaNumbers);
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { withAccount };
