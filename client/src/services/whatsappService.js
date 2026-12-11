import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';

/**
 * WhatsApp Cloud API credentials, stored per admin on the server.
 * The access token is write-only: the API only reports whether one is saved
 * (hasMetaAccessToken) and its last 4 characters.
 */
export const whatsappService = {
  async getCredentials() {
    const { data } = await axiosClient.get(ENDPOINTS.ADMIN_SETTINGS);
    return data.data;
  },

  /** Send only what changed. Omit (or send '') metaAccessToken to keep the saved token. */
  async saveCredentials({
    whatsappPhoneNumberId,
    whatsappBusinessAccountId,
    whatsappGraphApiVersion,
    metaAccessToken,
  }) {
    const payload = {
      whatsappPhoneNumberId,
      whatsappBusinessAccountId,
      whatsappGraphApiVersion,
    };
    if (metaAccessToken) payload.metaAccessToken = metaAccessToken;
    const { data } = await axiosClient.put(ENDPOINTS.ADMIN_SETTINGS, payload);
    return data.data;
  },

  /** The token Meta must send when it verifies the webhook callback URL. */
  async saveWebhookToken(webhookVerifyToken) {
    const { data } = await axiosClient.put(ENDPOINTS.ADMIN_SETTINGS, { webhookVerifyToken });
    return data.data;
  },

  async removeToken() {
    const { data } = await axiosClient.put(ENDPOINTS.ADMIN_SETTINGS, { metaAccessToken: null });
    return data.data;
  },

  /** Asks Meta whether the saved Phone Number ID + token work. */
  async verify() {
    const { data } = await axiosClient.post(ENDPOINTS.WHATSAPP_VERIFY);
    return data.data;
  },
};
