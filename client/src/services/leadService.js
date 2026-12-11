import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';

const unwrap = ({ data }) => data.data;

/** Leads saved in this project: imported from Excel / CSV or added by hand. */
export const leadService = {
  /** → { items, total, page, pages, limit } */
  list: ({ search, tag, city, source, optedOut, page = 1, limit = 25 } = {}) =>
    axiosClient
      .get(ENDPOINTS.LEADS, { params: { search: search || undefined, tag: tag || undefined, city: city || undefined, source: source || undefined, optedOut, page, limit } })
      .then(unwrap),
  /** → { tags, cities, total } */
  facets: () => axiosClient.get(`${ENDPOINTS.LEADS}/facets`).then(unwrap),
  create: (lead) => axiosClient.post(ENDPOINTS.LEADS, lead).then(unwrap),
  update: (id, patch) => axiosClient.patch(`${ENDPOINTS.LEADS}/${id}`, patch).then(unwrap),
  remove: (ids) => axiosClient.post(`${ENDPOINTS.LEADS}/delete`, { ids }).then(unwrap),
  tag: (ids, tags) => axiosClient.post(`${ENDPOINTS.LEADS}/tag`, { ids, tags }).then(unwrap),
  /** rows: [{ name, phone, email, city, tags, notes, __row }] → { created, updated, alreadySaved, duplicatesInFile, invalid, invalidCount } */
  import: ({ rows, tags, updateExisting }) => axiosClient.post(`${ENDPOINTS.LEADS}/import`, { rows, tags, updateExisting }).then(unwrap),
};
