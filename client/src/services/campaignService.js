import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';

const unwrap = ({ data }) => data.data;

/** Broadcast campaigns, sent through the WhatsApp queue. Stats come from live message statuses. */
export const campaignService = {
  list: () => axiosClient.get(ENDPOINTS.CAMPAIGNS).then(unwrap),
  get: (id) => axiosClient.get(`${ENDPOINTS.CAMPAIGNS}/${id}`).then(unwrap),
  /** Inbox contacts reachable per "messaged within" option → { all, days30, days7, days1 } */
  /** Inbox contacts of the number the broadcast is sent from (`from` = number id; default the selected one). */
  contactAudiences: (from) => axiosClient.get(`${ENDPOINTS.CAMPAIGNS}/audiences/contacts`, { params: from ? { from } : {} }).then(unwrap),
  /**
   * body: { name, templateId, variables: [{ kind: 'text'|'name'|'first_name', value }],
   *         audience: { source: 'company'|'contacts', label, selection }, sendNow, scheduledAt }
   */
  create: (body) => axiosClient.post(ENDPOINTS.CAMPAIGNS, body).then(unwrap),
  cancel: (id) => axiosClient.post(`${ENDPOINTS.CAMPAIGNS}/${id}/cancel`).then(unwrap),
  send: (id) => axiosClient.post(`${ENDPOINTS.CAMPAIGNS}/${id}/send`).then(unwrap),
  remove: (id) => axiosClient.delete(`${ENDPOINTS.CAMPAIGNS}/${id}`).then(unwrap),
};
