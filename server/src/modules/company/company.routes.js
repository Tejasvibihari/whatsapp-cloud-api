const express = require('express');
const { authenticateAdmin } = require('../../middlewares/auth.middleware');
const controller = require('./company.controller');

/** Read access to the company (website / app) database: /api/v1/admin/company */
const router = express.Router();

router.use(authenticateAdmin);

router.get('/status', controller.status);
router.get('/users', controller.users);
router.get('/users/cities', controller.cities);
router.post('/users/recipients', controller.recipients);
router.get('/users/:id', controller.user);
router.get('/users/:id/orders', controller.userOrders);
router.get('/brands', controller.brands);
// Leads recorded in the company admin panel (read-only).
router.get('/leads', controller.leads);
router.get('/leads/facets', controller.leadFacets);

module.exports = router;
