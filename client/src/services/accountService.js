import { mockRequest } from './mock/request';
import { businessAccount, connection, phoneNumbers } from './mock/data/account';

/**
 * WhatsApp Business Account, numbers and credentials.
 * Real API:
 *   getConnection:   GET   /account/connection
 *   getCredentials:  GET   /account/credentials        (super admin)
 *   rotateToken:     POST  /account/credentials/rotate (super admin)
 *   setWebhookField: PATCH /account/webhook             { field, enabled }
 *   updateProfile:   PATCH /me                          { name, email }
 *   changePassword:  POST  /me/password
 */
export const accountService = {
  getConnection() {
    return mockRequest('account', () => ({ phoneNumbers, webhook: connection.webhook, apiVersion: connection.apiVersion, businessAccount }));
  },

  getCredentials() {
    return mockRequest('account', () => ({ businessAccount, phoneNumbers, ...connection }));
  },

  rotateToken() {
    return mockRequest('account', () => {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      connection.token.lastFour = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
      connection.token.rotatedAt = new Date().toISOString();
      connection.token.expiresAt = new Date(Date.now() + 60 * 86400000).toISOString();
      connection.token.rotatedBy = 'You';
      return connection.token;
    }, { ms: 1000 });
  },

  setWebhookField(field, enabled) {
    return mockRequest('account', () => {
      connection.webhook.subscribedFields[field] = enabled;
      return connection.webhook.subscribedFields;
    }, { ms: 350 });
  },

  updateProfile(profile) {
    return mockRequest('account', () => profile, { ms: 600 });
  },

  changePassword() {
    return mockRequest('account', () => ({ ok: true }), { ms: 700 });
  },
};
