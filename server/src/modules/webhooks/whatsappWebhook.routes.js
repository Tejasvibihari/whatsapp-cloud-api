const express = require('express');
const asyncHandler = require('../../utils/asyncHandler');
const { isValidVerifyToken, hasValidSignature, processPayload } = require('./whatsappWebhook.service');

/**
 * Public endpoint Meta calls. Callback URL: https://<host>/api/v1/webhooks/whatsapp
 * No admin auth here - requests are authenticated by the verify token (GET)
 * and the X-Hub-Signature-256 header (POST).
 */
const router = express.Router();

// Shared URL: /api/v1/webhooks/whatsapp   Per Meta account: /api/v1/webhooks/whatsapp/<metaAccountId>
// The per-account URL only accepts that account's verify token and app secret.
const verify = asyncHandler(async (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && (await isValidVerifyToken(token, req.params.metaId))) {
    return res.status(200).type('text/plain').send(String(challenge ?? ''));
  }
  return res.sendStatus(403);
});

const receive = asyncHandler(async (req, res) => {
  if (!(await hasValidSignature(req, req.params.metaId))) return res.sendStatus(401);

  // Acknowledge at once: Meta retries (and eventually disables the webhook)
  // when it does not get a fast 200.
  res.sendStatus(200);
  processPayload(req.body).catch((error) => {
    console.error('[webhook] processing failed:', error.message);
  });
});

router.get('/', verify);
router.post('/', receive);
router.get('/:metaId', verify);
router.post('/:metaId', receive);

module.exports = router;
