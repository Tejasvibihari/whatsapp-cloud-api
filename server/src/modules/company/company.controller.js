const env = require('../../config/env');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { getExternalDbStatus } = require('../../config/externalDb');
const service = require('./company.service');

const status = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 200, 'Company database status', {
    ...getExternalDbStatus(),
    writesEnabled: env.company.writesEnabled,
  })
);

const users = asyncHandler(async (req, res) => {
  const { search, city, status: userStatus, page, limit } = req.query;
  return ApiResponse.send(res, 200, 'Company customers', await service.listUsers({ search, city, status: userStatus, page, limit }));
});

const cities = asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Customer cities', await service.listCities()));

const user = asyncHandler(async (req, res) =>
  ApiResponse.send(res, 200, 'Company customer', service.toUserDTO(await service.getUser(req.params.id)))
);

const userOrders = asyncHandler(async (req, res) => {
  const orders = await service.listOrdersByUserId(req.params.id, { scope: req.query.scope, limit: req.query.limit || 20 });
  return ApiResponse.send(res, 200, 'Customer orders', orders);
});

const recipients = asyncHandler(async (req, res) => {
  const { recipients: list, skipped } = await service.resolveRecipients(req.body || {});
  return ApiResponse.send(res, 200, 'Broadcast recipients', { count: list.length, skipped, recipients: list });
});

const brands = asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Bike brands', await service.listBrands()));

const leads = asyncHandler(async (req, res) => {
  const { search, status: leadStatus, city, source, page, limit } = req.query;
  return ApiResponse.send(res, 200, 'Company leads', await service.listCompanyLeads({ search, status: leadStatus, city, source, page, limit }));
});

const leadFacets = asyncHandler(async (req, res) => ApiResponse.send(res, 200, 'Company lead filters', await service.companyLeadFacets()));

module.exports = { status, users, cities, user, userOrders, recipients, brands, leads, leadFacets };
