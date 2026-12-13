const { updateProfile } = require('../admin/admin.service');
const SuperAdmin = require('./superAdmin.model');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const superAdminService = require('./superAdmin.service');

const register = asyncHandler(async (req, res) => {
  const result = await superAdminService.registerSuperAdmin(req.body);
  return ApiResponse.send(
    res,
    201,
    'Super admin registered successfully',
    result
  );
});

const login = asyncHandler(async (req, res) => {
  const result = await superAdminService.loginSuperAdmin(req.body);
  return ApiResponse.send(res, 200, 'Super admin logged in successfully', result);
});

const updateMe = asyncHandler(async (req, res) => {
  const profile = await updateProfile(SuperAdmin, req.user._id, req.body || {}, ['name', 'email']);
  return ApiResponse.send(res, 200, 'Profile updated', profile);
});

const getMe = asyncHandler(async (req, res) => {
  const profile = await superAdminService.getProfile(req.user._id);
  return ApiResponse.send(res, 200, 'Super admin profile fetched', profile);
});

const changePassword = asyncHandler(async (req, res) => {
  await superAdminService.changePassword(req.user._id, req.body);
  return ApiResponse.send(res, 200, 'Password updated successfully');
});

const getSettings = asyncHandler(async (req, res) => {
  const settings = await superAdminService.getSettings(req.user._id);
  return ApiResponse.send(res, 200, 'Super settings fetched', settings);
});

const updateSettings = asyncHandler(async (req, res) => {
  const settings = await superAdminService.updateSettings(req.user._id, req.body);
  return ApiResponse.send(res, 200, 'Super settings updated', settings);
});

const listAdmins = asyncHandler(async (req, res) => {
  const admins = await superAdminService.listAdmins();
  return ApiResponse.send(res, 200, 'Admins fetched successfully', admins);
});

const createAdmin = asyncHandler(async (req, res) => {
  const admin = await superAdminService.createAdmin(req.user._id, req.body, req.user);
  return ApiResponse.send(res, 201, 'Admin created successfully', admin);
});

const assignAdminPlan = asyncHandler(async (req, res) => {
  const admin = await superAdminService.assignAdminPlan(req.params.id, req.body, req.user);
  return ApiResponse.send(res, 200, 'Admin plan updated', admin);
});

const updateAdminStatus = asyncHandler(async (req, res) => {
  const admin = await superAdminService.updateAdminStatus(req.params.id, req.body, req.user);
  return ApiResponse.send(res, 200, 'Admin status updated', admin);
});

const deleteAdmin = asyncHandler(async (req, res) => {
  await superAdminService.deleteAdmin(req.params.id, req.user);
  return ApiResponse.send(res, 200, 'Admin deleted successfully');
});

module.exports = {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
  getSettings,
  updateSettings,
  listAdmins,
  createAdmin,
  assignAdminPlan,
  updateAdminStatus,
  deleteAdmin,
};
