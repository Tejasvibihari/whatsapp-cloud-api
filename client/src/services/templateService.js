import { mockRequest } from './mock/request';
import { templates } from './mock/data/templates';

/**
 * Real API:
 *   list: GET  /templates            (proxied from Graph API /{waba-id}/message_templates)
 *   sync: POST /templates/sync       (pulls latest approval status from Meta)
 */
export const templateService = {
  list({ status } = {}) {
    return mockRequest('templates', () =>
      templates
        .filter((t) => !status || t.status === status)
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)),
    );
  },

  sync() {
    return mockRequest('templates', () => ({ syncedAt: new Date().toISOString(), changed: 0 }), { ms: 1200 });
  },
};
