/**
 * Role and access config. The ONLY place that decides who sees what.
 * Sidebar, route guards, header titles and page-level checks all read from here.
 */
import { matchPath } from 'react-router-dom';
import {
  LayoutDashboard,
  MessagesSquare,
  Megaphone,
  Workflow,
  FileText,
  UserPlus,
  ClipboardList,
  UsersRound,
  Settings,
  Users,
  CreditCard,
  ScrollText,
  KeyRound,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';

export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
};

export const ROLE_LABELS = {
  [ROLES.SUPER_ADMIN]: 'Super admin',
  [ROLES.ADMIN]: 'Admin',
};

const EVERYONE = [ROLES.SUPER_ADMIN, ROLES.ADMIN];
const SUPER_ONLY = [ROLES.SUPER_ADMIN];
const ADMIN_ONLY = [ROLES.ADMIN];

/** Sidebar groups, in display order. `label: null` renders without a heading. */
export const NAV_SECTIONS = [
  { id: 'overview', label: null },
  { id: 'engage', label: 'Engage' },
  { id: 'library', label: 'Library' },
  { id: 'admin', label: 'Administration' },
  { id: 'account', label: null, pinBottom: true },
];

/**
 * Every authenticated route. `nav: false` keeps a route out of the sidebar
 * (it still gets a title and a guard). `parent` highlights the parent nav item.
 */
export const APP_ROUTES = [
  { key: 'dashboard', path: ROUTES.DASHBOARD, title: 'Dashboard', icon: LayoutDashboard, section: 'overview', roles: EVERYONE },
  { key: 'messages', path: ROUTES.MESSAGES, title: 'Messages', icon: MessagesSquare, section: 'engage', roles: ADMIN_ONLY },
  { key: 'broadcasts', path: ROUTES.BROADCASTS, title: 'Broadcasts', icon: Megaphone, section: 'engage', roles: ADMIN_ONLY },
  { key: 'flows', path: ROUTES.FLOWS, title: 'Flows', icon: Workflow, section: 'engage', roles: ADMIN_ONLY },
  { key: 'flowBuilder', path: ROUTES.FLOW_BUILDER, title: 'Flow builder', parent: 'flows', roles: ADMIN_ONLY, nav: false },
  { key: 'templates', path: ROUTES.TEMPLATES, title: 'Templates', icon: FileText, section: 'library', roles: ADMIN_ONLY },
  // Customers: registered in the company app (company database). Leads: imported / added here (this database).
  { key: 'customers', path: ROUTES.CUSTOMERS, title: 'Customers', icon: UsersRound, section: 'library', roles: ADMIN_ONLY },
  { key: 'companyLeads', path: ROUTES.COMPANY_LEADS, title: 'Repairo Moto leads', icon: ClipboardList, section: 'library', roles: ADMIN_ONLY },
  { key: 'leads', path: ROUTES.LEADS, title: 'Leads', icon: UserPlus, section: 'library', roles: ADMIN_ONLY },
  { key: 'users', path: ROUTES.USERS, title: 'Users', icon: Users, section: 'admin', roles: SUPER_ONLY },
  { key: 'plans', path: ROUTES.PLANS, title: 'Plans', icon: CreditCard, section: 'admin', roles: SUPER_ONLY },
  { key: 'auditLogs', path: ROUTES.AUDIT_LOGS, title: 'Audit log', icon: ScrollText, section: 'admin', roles: SUPER_ONLY },
  { key: 'apiCredentials', path: ROUTES.API_CREDENTIALS, title: 'API credentials', icon: KeyRound, section: 'account', roles: ADMIN_ONLY },
  { key: 'settings', path: ROUTES.SETTINGS, title: 'Settings', icon: Settings, section: 'account', roles: EVERYONE },
];

/** Actions inside pages that are narrower than the page itself. */
export const PERMISSIONS = {
  'connection.manage': ADMIN_ONLY,
  'whatsapp.credentials': ADMIN_ONLY,
  'users.manage': SUPER_ONLY,
  'credentials.rotate': SUPER_ONLY,
  // Broadcasts and templates use the admin's own WhatsApp account.
  'campaigns.create': ADMIN_ONLY,
  // Flows and company data belong to an admin's own WhatsApp number and database link.
  'flows.edit': ADMIN_ONLY,
  'company.read': ADMIN_ONLY,
};

const routesByKey = Object.fromEntries(APP_ROUTES.map((r) => [r.key, r]));

export const getRoute = (key) => routesByKey[key];

export const canAccessRoute = (role, key) => Boolean(role && routesByKey[key]?.roles.includes(role));

export const can = (role, permission) => Boolean(role && PERMISSIONS[permission]?.includes(role));

export const findRouteByPath = (pathname) =>
  APP_ROUTES.find((r) => matchPath({ path: r.path, end: true }, pathname)) ?? null;

export const getNavForRole = (role) =>
  NAV_SECTIONS.map((section) => ({
    ...section,
    items: APP_ROUTES.filter(
      (r) => r.nav !== false && r.section === section.id && r.roles.includes(role),
    ),
  })).filter((section) => section.items.length > 0);
