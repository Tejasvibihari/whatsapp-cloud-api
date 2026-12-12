import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';

const unwrap = ({ data }) => data.data;
const BASE = ENDPOINTS.META_ACCOUNTS;

function storage(key) {
  return {
    get: () => {
      try {
        return localStorage.getItem(key) || null;
      } catch {
        return null;
      }
    },
    set: (id) => {
      try {
        if (id) localStorage.setItem(key, id);
        else localStorage.removeItem(key);
      } catch {
        // Private mode: the selection just won't survive a reload.
      }
    },
  };
}

/**
 * What the top bar has selected. Every API request carries both as
 * `X-Meta-Account-Id` and `X-Account-Id` (the phone number).
 * Keys must match api/axiosClient.js.
 */
export const metaStore = storage('relay.meta');
export const accountStore = storage('relay.account');

export const PURPOSES = {
  general: { label: 'General', dot: 'bg-ink-3', soft: 'bg-raised text-ink-2' },
  marketing: { label: 'Marketing & offers', dot: 'bg-[#7f66ff]', soft: 'bg-data-soft text-data-ink' },
  notifications: { label: 'Order notifications', dot: 'bg-info', soft: 'bg-info-soft text-info-ink' },
  support: { label: 'Customer care', dot: 'bg-accent', soft: 'bg-accent-soft text-accent-ink' },
};

/** How a number is named everywhere: your label, else the number itself. */
export const numberLabel = (n) => (n ? n.name || n.displayNumber || `ID ${n.phoneNumberId}` : '');

/** Webhook callback URL Meta should call for one Meta account. */
export function webhookUrl(metaId) {
  const base = import.meta.env.VITE_API_BASE_URL || '/api';
  const absolute = /^https?:\/\//i.test(base) ? base : `${window.location.origin}${base.startsWith('/') ? '' : '/'}${base}`;
  return `${absolute.replace(/\/$/, '')}/v1/webhooks/whatsapp/${metaId}`;
}

/**
 * Meta accounts (App ID + Messaging Account + one access token + webhook) and
 * their phone numbers: /api/v1/admin/meta-accounts.
 * Secrets are write-only: the API reports hasAccessToken / accessTokenLast4 / hasAppSecret.
 */
export const metaAccountService = {
  /** → [{ id, name, appId, wabaId, graphApiVersion, isDefault, webhookVerifyToken, hasAppSecret, lastWebhookAt, lastSyncedAt, numbers: [...] }] */
  list: () => axiosClient.get(BASE).then(unwrap),
  /** { appId, wabaId, accessToken, name?, graphApiVersion?, webhookVerifyToken? } - Meta is checked and numbers read before saving. */
  connect: (body) => axiosClient.post(BASE, body, { timeout: 60000 }).then(unwrap),
  /** Omit accessToken / appSecret (or send '') to keep them; null removes. */
  update: (id, body) => axiosClient.patch(`${BASE}/${id}`, body).then(unwrap),
  sync: (id) => axiosClient.post(`${BASE}/${id}/sync`, null, { timeout: 60000 }).then(unwrap),
  setDefault: (id) => axiosClient.post(`${BASE}/${id}/default`).then(unwrap),
  /** → { business, webhook: { subscribed, apps }, lastWebhookAt, issues } */
  health: (id) => axiosClient.get(`${BASE}/${id}/health`).then(unwrap),
  subscribe: (id) => axiosClient.post(`${BASE}/${id}/subscribe`).then(unwrap),
  /** purge: also delete its chats, flows and broadcasts. */
  remove: (id, { purge = false } = {}) => axiosClient.delete(`${BASE}/${id}`, { params: purge ? { purge: 1 } : {} }).then(unwrap),

  /** { name?, purpose? } */
  updateNumber: (numberId, body) => axiosClient.patch(`${BASE}/numbers/${numberId}`, body).then(unwrap),
  setDefaultNumber: (numberId) => axiosClient.post(`${BASE}/numbers/${numberId}/default`).then(unwrap),
};
