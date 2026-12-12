const express = require('express');
const { authenticateAdmin } = require('../../middlewares/auth.middleware');
const { withAccount } = require('../../middlewares/account.middleware');
const controller = require('./flow.controller');

/** Chatbot flows: /api/v1/admin/flows */
const router = express.Router();

router.use(authenticateAdmin, withAccount);

router.get('/', controller.list);
router.post('/', controller.create);
router.get('/templates', controller.templates);
router.get('/other-accounts', controller.otherAccounts);
router.get('/:id', controller.get);
router.put('/:id', controller.update);
router.patch('/:id/status', controller.setStatus);
router.post('/:id/duplicate', controller.duplicate);
router.post('/:id/copy', controller.copy);
router.patch('/:id/number', controller.setNumber);
router.delete('/:id', controller.remove);
router.get('/:id/sessions', controller.sessions);

module.exports = router;
