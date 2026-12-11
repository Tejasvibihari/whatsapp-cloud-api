import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';

export const healthService = {
  check: async () => {
    const response = await axiosClient.get(ENDPOINTS.HEALTH);
    return response.data;
  },
};
