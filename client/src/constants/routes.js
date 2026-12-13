export const ROUTES = {
  LOGIN: '/login',
  DASHBOARD: '/dashboard',
  MESSAGES: '/messages',
  BROADCASTS: '/broadcasts',
  FLOWS: '/flows',
  FLOW_BUILDER: '/flows/:flowId',
  TEMPLATES: '/templates',
  CUSTOMERS: '/customers',
  LEADS: '/leads',
  COMPANY_LEADS: '/repairo-leads',
  SETTINGS: '/settings',
  USERS: '/users',
  PLANS: '/plans',
  AUDIT_LOGS: '/audit-logs',
  API_CREDENTIALS: '/api-credentials',
  FORBIDDEN: '/403',
};

export const flowBuilderPath = (flowId) => `/flows/${flowId}`;
