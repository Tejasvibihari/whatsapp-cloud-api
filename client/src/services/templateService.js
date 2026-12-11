import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';

const unwrap = ({ data }) => data.data;

/** Message templates, read live from your WhatsApp Business Account on Meta. */
export const templateService = {
  /** → [{ id, name, language, category, status, header, body, footer, buttons, sample, variableCount, sendable, unsupportedReason, rejectionReason }] */
  list: ({ status } = {}) => axiosClient.get(ENDPOINTS.TEMPLATES, { params: { status: status || undefined } }).then(unwrap),

  /** Templates are always fetched fresh from Meta, so a sync is a re-fetch. */
  async sync() {
    const list = await templateService.list();
    return { syncedAt: new Date().toISOString(), count: list.length };
  },
};
