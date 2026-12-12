import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';

const unwrap = ({ data }) => data.data;

/** Chatbot flows (canvas graphs) stored on the server. */
export const flowService = {
  list: () => axiosClient.get(ENDPOINTS.FLOWS).then(unwrap),
  templates: () => axiosClient.get(`${ENDPOINTS.FLOWS}/templates`).then(unwrap),
  get: (id) => axiosClient.get(`${ENDPOINTS.FLOWS}/${id}`).then(unwrap),
  create: ({ template = 'blank', name } = {}) => axiosClient.post(ENDPOINTS.FLOWS, { template, name }).then(unwrap),
  /** body: { name?, description?, languages?, settings?, nodes?, edges? } */
  save: (id, body) => axiosClient.put(`${ENDPOINTS.FLOWS}/${id}`, body).then(unwrap),
  setStatus: (id, status) => axiosClient.patch(`${ENDPOINTS.FLOWS}/${id}/status`, { status }).then(unwrap),
  duplicate: (id) => axiosClient.post(`${ENDPOINTS.FLOWS}/${id}/duplicate`).then(unwrap),
  /**
   * Copies a flow (from any of your WhatsApp accounts) into `accountId`, or the
   * selected account when omitted, as a draft. move: delete the original.
   * → { flow, account: { id, name }, moved }
   */
  copy: (id, { accountId, move = false } = {}) => axiosClient.post(`${ENDPOINTS.FLOWS}/${id}/copy`, { accountId, move }).then(unwrap),
  /** "Runs on": move a flow to another number of the selected Meta account. */
  setNumber: (id, accountId) => axiosClient.patch(`${ENDPOINTS.FLOWS}/${id}/number`, { accountId }).then(unwrap),
  /** Flows on your other WhatsApp accounts: [{ account, flows: [...] }] */
  otherAccounts: () => axiosClient.get(`${ENDPOINTS.FLOWS}/other-accounts`).then(unwrap),
  remove: (id) => axiosClient.delete(`${ENDPOINTS.FLOWS}/${id}`).then(unwrap),
  sessions: (id, limit = 20) => axiosClient.get(`${ENDPOINTS.FLOWS}/${id}/sessions`, { params: { limit } }).then(unwrap),
};
