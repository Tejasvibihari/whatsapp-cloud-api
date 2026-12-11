import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';

export const externalDbService = {
  async getStatus() {
    const { data } = await axiosClient.get(ENDPOINTS.ADMIN_EXTERNAL_DB_STATUS);
    return data.data;
  },
};
