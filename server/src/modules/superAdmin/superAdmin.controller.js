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

module.exports = {
  register,
  login,
  getMe,
  changePassword,
  getSettings,
  updateSettings,
};
