import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';

const unwrap = ({ data }) => data.data;

/** Read access to the company (website / app) database. */
export const companyService = {
  status: () => axiosClient.get(`${ENDPOINTS.COMPANY}/status`).then(unwrap),
  /** → { items, total, page, pages, limit } */
  users: ({ search, city, page = 1, limit = 25 } = {}) =>
    axiosClient.get(`${ENDPOINTS.COMPANY}/users`, { params: { search: search || undefined, city: city || undefined, page, limit } }).then(unwrap),
  cities: () => axiosClient.get(`${ENDPOINTS.COMPANY}/users/cities`).then(unwrap),
  userOrders: (id, scope = 'recent') => axiosClient.get(`${ENDPOINTS.COMPANY}/users/${id}/orders`, { params: { scope } }).then(unwrap),
  /** { userIds } or { all: true, search?, city?, exclude? } → { count, skipped, recipients } */
  recipients: (selection) => axiosClient.post(`${ENDPOINTS.COMPANY}/users/recipients`, selection).then(unwrap),
  brands: () => axiosClient.get(`${ENDPOINTS.COMPANY}/brands`).then(unwrap),
  /** Leads from the company admin panel → { items, total, page, pages, limit } */
  leads: ({ search, status, city, source, page = 1, limit = 25 } = {}) =>
    axiosClient
      .get(`${ENDPOINTS.COMPANY}/leads`, { params: { search: search || undefined, status: status || undefined, city: city || undefined, source: source || undefined, page, limit } })
      .then(unwrap),
  /** → { statuses, cities, sources, total } */
  leadFacets: () => axiosClient.get(`${ENDPOINTS.COMPANY}/leads/facets`).then(unwrap),
};
