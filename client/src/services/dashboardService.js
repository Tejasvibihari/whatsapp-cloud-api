import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';
import { ROLES } from '@/config/navigation';

const unwrap = ({ data }) => data.data;

/** Message stats from real WhatsApp traffic: the admin's own numbers, or the whole platform for a super admin. */
export const dashboardService = {
  getOverview: (role) => axiosClient.get(role === ROLES.SUPER_ADMIN ? ENDPOINTS.SUPER_ADMIN_OVERVIEW : ENDPOINTS.ADMIN_DASHBOARD).then(unwrap),
};
