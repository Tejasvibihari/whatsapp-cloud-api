const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { getExternalDbStatus } = require('../../config/externalDb');
const adminService = require('./admin.service');

const register = asyncHandler(async (req, res) => {
  const result = await adminService.registerAdmin(req.body);
  return ApiResponse.send(res, 201, 'Admin registered successfully', result);
});

const login = asyncHandler(async (req, res) => {
  const result = await adminService.loginAdmin(req.body);
  return ApiResponse.send(res, 200, 'Admin logged in successfully', result);
});

const getMe = asyncHandler(async (req, res) => {
  const profile = await adminService.getProfile(req.user._id);
  return ApiResponse.send(res, 200, 'Admin profile fetched', profile);
});

const updateMe = asyncHandler(async (req, res) => {
  const profile = await adminService.updateAdminProfile(req.user._id, req.body || {});
  return ApiResponse.send(res, 200, 'Profile updated', profile);
});

const changePassword = asyncHandler(async (req, res) => {
  await adminService.changePassword(req.user._id, req.body);
  return ApiResponse.send(res, 200, 'Password updated successfully');
});

const getSettings = asyncHandler(async (req, res) => {
  const settings = await adminService.getSettings(req.user._id);
  return ApiResponse.send(res, 200, 'Admin settings fetched', settings);
});

const updateSettings = asyncHandler(async (req, res) => {
  const settings = await adminService.updateSettings(req.user._id, req.body);
  return ApiResponse.send(res, 200, 'Admin settings updated', settings);
});

const externalDbStatus = asyncHandler(async (req, res) => {
  return ApiResponse.send(res, 200, 'External database status fetched', getExternalDbStatus());
});

module.exports = {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
  getSettings,
  updateSettings,
  externalDbStatus,
};
