export const ROUTES = {
  LOGIN: '/login',
  DASHBOARD: '/dashboard',
  MESSAGES: '/messages',
  BROADCASTS: '/broadcasts',
  FLOWS: '/flows',
  FLOW_BUILDER: '/flows/:flowId',
  TEMPLATES: '/templates',
  CONTACTS: '/contacts',
  SETTINGS: '/settings',
  USERS: '/users',
  AUDIT_LOGS: '/audit-logs',
  API_CREDENTIALS: '/api-credentials',
  FORBIDDEN: '/403',
};

export const flowBuilderPath = (flowId) => `/flows/${flowId}`;
