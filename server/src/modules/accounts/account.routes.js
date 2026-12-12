const express = require('express');
const { authenticateAdmin } = require('../../middlewares/auth.middleware');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const service = require('./account.service');

/**
 * Meta accounts (App ID + Messaging Account + token + webhook) and their phone numbers.
 *   /api/v1/admin/meta-accounts
 */
const router = express.Router();
router.use(authenticateAdmin);

const send = (status, message, fn) =>
  asyncHandler(async (req, res) => ApiResponse.send(res, status, message, await fn(req)));
const admin = (req) => req.user._id;

router.get('/', send(200, 'Meta accounts', (req) => service.listMetaAccounts(admin(req))));
// body: { appId, wabaId, accessToken, name?, graphApiVersion? } - reads the numbers from Meta.
router.post('/', send(201, 'Meta account connected', (req) => service.connectMetaAccount(admin(req), req.body || {})));

// Numbers (static paths before /:id).
router.patch('/numbers/:numberId', send(200, 'Number saved', (req) => service.updateNumber(admin(req), req.params.numberId, req.body || {})));
router.post('/numbers/:numberId/default', send(200, 'Default number changed', (req) => service.setDefaultNumber(admin(req), req.params.numberId)));

router.patch('/:id', send(200, 'Meta account saved', (req) => service.updateMetaAccount(admin(req), req.params.id, req.body || {})));
router.post('/:id/sync', send(200, 'Numbers synced', (req) => service.syncNumbers(admin(req), req.params.id)));
router.post('/:id/default', send(200, 'Default Meta account changed', (req) => service.setDefaultMeta(admin(req), req.params.id)));
router.get('/:id/health', send(200, 'Meta account health', (req) => service.metaHealth(admin(req), req.params.id)));
router.post('/:id/subscribe', send(200, 'Webhooks subscribed', (req) => service.subscribeWebhooks(admin(req), req.params.id)));
router.delete('/:id', send(200, 'Meta account removed', (req) => service.deleteMetaAccount(admin(req), req.params.id, { purge: req.query.purge === '1' })));

module.exports = router;
