const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const { authenticateAdmin } = require('../../middlewares/auth.middleware');
const controller = require('./conversation.controller');
const { validateSendMessage, validateStartConversation } = require('./conversation.validation');

/** Admin inbox: /api/v1/admin/conversations */
const router = express.Router();

router.use(authenticateAdmin);

// Live updates (Server-Sent Events): "message", "status" and "read" events.
router.get('/stream', controller.stream);
// Approved templates from Meta, for replying after the 24h window closes.
router.get('/templates', controller.templates);
// Inbound photos, voice notes, documents...
router.get('/media/:mediaId', controller.media);

router.get('/', controller.list);
router.post('/', validate(validateStartConversation), controller.start);
router.get('/:id', controller.get);
router.get('/:id/messages', controller.messages);
router.post('/:id/messages', validate(validateSendMessage), controller.send);
router.post('/:id/read', controller.markRead);
router.post('/:id/resume-bot', controller.resumeBot);

module.exports = router;
