import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';

const AUDIT_ACTIONS = {
  'admin.created': 'Admin created',
  'admin.suspended': 'Admin suspended',
  'admin.reactivated': 'Admin reactivated',
  'admin.removed': 'Admin removed',
  'plan.assigned': 'Plan updated',
};

export const auditService = {
  async list({ action, q } = {}) {
    const { data } = await axiosClient.get(ENDPOINTS.SUPER_ADMIN_AUDIT_LOGS, {
      params: { action: action || undefined, q: q || undefined },
    });
    return data.data || [];
  },
  actions: AUDIT_ACTIONS,
};
