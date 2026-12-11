import { mockRequest } from './mock/request';
import { AUDIT_ACTIONS, auditLogs } from './mock/data/audit';

/** Real API (super admin only): GET /audit-logs?actor=&action=&q= */
export const auditService = {
  list() {
    return mockRequest('audit', () => auditLogs);
  },
  actions: AUDIT_ACTIONS,
};
