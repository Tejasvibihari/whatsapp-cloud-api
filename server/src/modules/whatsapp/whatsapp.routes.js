const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const { authenticateAdmin } = require('../../middlewares/auth.middleware');
const { withAccount } = require('../../middlewares/account.middleware');
const controller = require('./whatsapp.controller');
const { validateSendMessage, validateBulkMessage } = require('./whatsapp.validation');

const router = express.Router();

router.use(authenticateAdmin, withAccount);

// Checks the saved Phone Number ID + token against Meta.
router.post('/verify', controller.verify);

// Live account health from Meta (cached for a minute; ?fresh=1 skips the cache).
router.get('/connection', controller.connection);
router.post('/connection/subscribe', controller.subscribeWebhooks);

// One message, sent immediately (used for test sends and, later, live chat / bot replies).
router.post('/messages', validate(validateSendMessage), controller.sendMessage);

// Many messages, processed by the queue worker (used for broadcasts).
router.post('/messages/bulk', validate(validateBulkMessage), controller.sendBulk);
router.get('/batches/:batchId', controller.getBatch);

module.exports = router;
