import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';

const unwrap = ({ data }) => data.data;

/** Live state of the admin's WhatsApp connection, read from Meta. */
export const connectionService = {
  /** → { configured, sender, phoneNumbers, businessAccount, webhook, lastWebhookAt, apiVersion, issues } */
  get: ({ fresh = false } = {}) => axiosClient.get(ENDPOINTS.WHATSAPP_CONNECTION, { params: fresh ? { fresh: 1 } : {} }).then(unwrap),
  subscribeWebhooks: () => axiosClient.post(`${ENDPOINTS.WHATSAPP_CONNECTION}/subscribe`).then(unwrap),
};
