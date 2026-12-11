const express = require('express');
const { authenticateAdmin } = require('../../middlewares/auth.middleware');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const service = require('./lead.service');

/** Leads saved in this project (imported from Excel or added by hand): /api/v1/admin/leads */
const router = express.Router();

router.use(authenticateAdmin);

const admin = (req) => req.user._id;
const send = (status, message, fn) => asyncHandler(async (req, res) => ApiResponse.send(res, status, message, await fn(req)));

router.get('/', send(200, 'Leads fetched', (req) => service.listLeads(admin(req), req.query)));
router.get('/facets', send(200, 'Lead filters', (req) => service.listFacets(admin(req))));
router.post('/', send(201, 'Lead added', (req) => service.createLead(admin(req), req.body, req.user)));
router.post('/import', send(200, 'Leads imported', (req) => service.importLeads(admin(req), req.body || {}, req.user)));
router.post('/delete', send(200, 'Leads deleted', (req) => service.deleteLeads(admin(req), req.body?.ids)));
router.post('/tag', send(200, 'Leads tagged', (req) => service.tagLeads(admin(req), req.body?.ids, req.body?.tags)));
router.post('/recipients', send(200, 'Recipients', async (req) => {
  const { recipients } = await service.resolveRecipients(admin(req), req.body || {});
  return { count: recipients.length };
}));
router.patch('/:id', send(200, 'Lead saved', (req) => service.updateLead(admin(req), req.params.id, req.body || {})));
router.delete('/:id', send(200, 'Lead deleted', (req) => service.deleteLeads(admin(req), [req.params.id])));

module.exports = router;
