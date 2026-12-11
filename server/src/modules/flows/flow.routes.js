const express = require('express');
const { authenticateAdmin } = require('../../middlewares/auth.middleware');
const controller = require('./flow.controller');

/** Chatbot flows: /api/v1/admin/flows */
const router = express.Router();

router.use(authenticateAdmin);

router.get('/', controller.list);
router.post('/', controller.create);
router.get('/templates', controller.templates);
router.get('/:id', controller.get);
router.put('/:id', controller.update);
router.patch('/:id/status', controller.setStatus);
router.post('/:id/duplicate', controller.duplicate);
router.delete('/:id', controller.remove);
router.get('/:id/sessions', controller.sessions);

module.exports = router;
