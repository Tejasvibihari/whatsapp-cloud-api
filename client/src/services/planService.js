import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';

const unwrap = ({ data }) => data.data;

export const planService = {
  listPublic: () => axiosClient.get(ENDPOINTS.PLANS).then(unwrap),
  listAll: () => axiosClient.get(ENDPOINTS.SUPER_ADMIN_PLANS).then(unwrap),
  create: (payload) => axiosClient.post(ENDPOINTS.SUPER_ADMIN_PLANS, payload).then(unwrap),
  update: (id, payload) => axiosClient.put(`${ENDPOINTS.SUPER_ADMIN_PLANS}/${id}`, payload).then(unwrap),
  remove: (id) => axiosClient.delete(`${ENDPOINTS.SUPER_ADMIN_PLANS}/${id}`).then(unwrap),
};
