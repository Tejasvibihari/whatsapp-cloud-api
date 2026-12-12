import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';

const BASE = ENDPOINTS.CONVERSATIONS;

/** The server takes files as the raw request body, with the details in the query string. */
export function rawFileConfig(file, params, onProgress) {
  return {
    headers: { 'Content-Type': 'application/octet-stream' },
    params: { ...params, mime: file.type || 'application/octet-stream', filename: file.name },
    timeout: 5 * 60 * 1000,
    ...(onProgress && {
      onUploadProgress: (e) => e.total && onProgress(Math.round((e.loaded / e.total) * 100)),
    }),
  };
}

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

  /** headerMedia: { type: 'image'|'video'|'document', id } from uploadMedia(), for media-header templates. */
  async sendTemplate(id, { name, language, variables, preview, headerMedia }, clientRef) {
    const { data } = await axiosClient.post(`${BASE}/${id}/messages`, {
      type: 'template',
      name,
      language,
      variables,
      preview,
      clientRef,
      ...(headerMedia && { headerMedia }),
    });
    return data.data;
  },

  /** Photo / video / audio / document. `kind` is the WhatsApp message type. */
  async sendMedia(id, { file, kind, caption }, clientRef, onProgress) {
    const { data } = await axiosClient.post(`${BASE}/${id}/media`, file, {
      ...rawFileConfig(file, { kind, caption: caption || undefined, clientRef }, onProgress),
    });
    return data.data;
  },

  /** Uploads without sending; → { id, kind, mimeType, filename }. */
  async uploadMedia(file, kind, onProgress) {
    const { data } = await axiosClient.post(`${BASE}/media`, file, rawFileConfig(file, { kind }, onProgress));
    return data.data;
  },

  async sendLocation(id, { latitude, longitude, name, address }, clientRef) {
    const { data } = await axiosClient.post(`${BASE}/${id}/messages`, {
      type: 'location',
      latitude,
      longitude,
      ...(name && { name }),
      ...(address && { address }),
      clientRef,
    });
    return data.data;
  },

  /** contacts: [{ name, phone }] */
  async sendContacts(id, contacts, clientRef) {
    const { data } = await axiosClient.post(`${BASE}/${id}/messages`, { type: 'contacts', contacts, clientRef });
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
