import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';

function normalizeUser(user) {
  return {
    ...user,
    id: user.id || user._id,
    status: user.status || (user.isActive ? 'active' : 'suspended'),
    lastActiveAt: user.lastActiveAt ?? user.lastLoginAt ?? null,
  };
}

export const userService = {
  async list() {
    const response = await axiosClient.get(ENDPOINTS.SUPER_ADMIN_ADMINS);
    return (response.data.data || []).map(normalizeUser);
  },

  async create({ name, identifier, email, mobileNumber, password, businessName, planId, planStartDate, planEndDate }) {
    const response = await axiosClient.post(ENDPOINTS.SUPER_ADMIN_ADMINS, {
      name,
      identifier,
      email,
      mobileNumber,
      password,
      businessName,
      ...(planId && { planId }),
      ...(planStartDate && { planStartDate }),
      ...(planEndDate && { planEndDate }),
    });
    return normalizeUser(response.data.data);
  },

  async assignPlan(id, payload) {
    const response = await axiosClient.patch(
      `${ENDPOINTS.SUPER_ADMIN_ADMINS}/${id}/plan`,
      payload
    );
    return normalizeUser(response.data.data);
  },

  async setStatus(id, status) {
    const response = await axiosClient.patch(
      `${ENDPOINTS.SUPER_ADMIN_ADMINS}/${id}/status`,
      { status }
    );
    return normalizeUser(response.data.data);
  },

  async remove(id) {
    await axiosClient.delete(`${ENDPOINTS.SUPER_ADMIN_ADMINS}/${id}`);
  },
};
