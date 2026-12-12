import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';
import { rawFileConfig } from '@/services/conversationService';

const unwrap = ({ data }) => data.data;

/** Message templates, read and created live on your WhatsApp Business Account on Meta. */
export const templateService = {
  /** → [{ id, name, language, category, status, header, body, footer, buttons, sample, variableCount, sendable, unsupportedReason, rejectionReason }] */
  list: ({ status } = {}) =>
    axiosClient
      .get(ENDPOINTS.TEMPLATES, { params: { status: status || undefined } })
      .then(unwrap),

  /** Submit a new template (UTILITY, MARKETING, or AUTHENTICATION) to Meta for review. */
  create: (payload) => axiosClient.post(ENDPOINTS.TEMPLATES, payload).then(unwrap),

  /**
   * Uploads a header sample (IMAGE: jpg/png, VIDEO: mp4, DOCUMENT: pdf) to Meta.
   * → { handle, format, filename, mimeType, size }; pass `handle` as `headerHandle` to create().
   */
  uploadHeaderMedia: (file, format, onProgress) =>
    axiosClient
      .post(`${ENDPOINTS.TEMPLATES}/header-media`, file, rawFileConfig(file, { format }, onProgress))
      .then(unwrap),

  /** Templates are always fetched fresh from Meta, so a sync is a re-fetch. */
  async sync() {
    const list = await templateService.list();
    return { syncedAt: new Date().toISOString(), count: list.length };
  },
};
