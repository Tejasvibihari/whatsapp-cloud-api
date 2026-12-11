import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';

const BASE = ENDPOINTS.CONVERSATIONS;

/**
 * Admin inbox API (/api/v1/admin/conversations).
 * Live updates come from the event stream, see useInboxStream.
 */
export const conversationService = {
  /** { items, hasMore, unreadTotal } — newest activity first. Page with `before` = lastMessageAt of the last item. */
  async list({ search, before, limit } = {}) {
    const { data } = await axiosClient.get(BASE, {
      params: { ...(search && { search }), ...(before && { before }), ...(limit && { limit }) },
    });
    return data.data;
  },

  async get(id) {
    const { data } = await axiosClient.get(`${BASE}/${id}`);
    return data.data;
  },

  /** { items, hasMore } — oldest to newest. Page backwards with `before` = id of the oldest message shown. */
  async messages(id, { before, limit } = {}) {
    const { data } = await axiosClient.get(`${BASE}/${id}/messages`, {
      params: { ...(before && { before }), ...(limit && { limit }) },
    });
    return data.data;
  },

  /** Starts (or reopens) a chat with a number. */
  async start({ phone, name }) {
    const { data } = await axiosClient.post(BASE, { phone, ...(name && { name }) });
    return data.data;
  },

  async sendText(id, body, clientRef) {
    const { data } = await axiosClient.post(`${BASE}/${id}/messages`, { type: 'text', body, clientRef });
    return data.data;
  },

  async sendTemplate(id, { name, language, variables, preview }, clientRef) {
    const { data } = await axiosClient.post(`${BASE}/${id}/messages`, {
      type: 'template',
      name,
      language,
      variables,
      preview,
      clientRef,
    });
    return data.data;
  },

  /** Lets chatbot flows answer this customer again after a hand-off. */
  async resumeBot(id) {
    const { data } = await axiosClient.post(`${BASE}/${id}/resume-bot`);
    return data.data;
  },

  async markRead(id) {
    const { data } = await axiosClient.post(`${BASE}/${id}/read`);
    return data.data;
  },

  /** { templates, skipped } — approved templates the inbox can send. */
  async templates() {
    const { data } = await axiosClient.get(`${BASE}/templates`);
    return data.data;
  },

  /** Inbound media as a Blob (the request needs the auth header, so <img src> can't load it directly). */
  async media(mediaId) {
    const { data } = await axiosClient.get(`${BASE}/media/${mediaId}`, { responseType: 'blob', timeout: 60000 });
    return data;
  },
};
