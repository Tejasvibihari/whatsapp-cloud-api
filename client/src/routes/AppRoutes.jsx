import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Spinner } from '@/components/ui';
import { APP_ROUTES } from '@/config/navigation';
import { ROUTES } from '@/constants/routes';
import DashboardLayout from '@/layouts/DashboardLayout';
import LoginPage from '@/pages/LoginPage';
import ForbiddenPage from '@/pages/ForbiddenPage';
import NotFoundPage from '@/pages/NotFoundPage';
import { ProtectedRoute, PublicOnlyRoute } from './ProtectedRoute';
import { RoleRoute } from './RoleRoute';

/**
 * Route key (from config/navigation.js) → page component.
 * Adding a page: add an entry to APP_ROUTES, then map its key here.
 */
const PAGES = {
  dashboard: lazy(() => import('@/pages/DashboardPage')),
  messages: lazy(() => import('@/pages/MessagesPage')),
  broadcasts: lazy(() => import('@/pages/BroadcastsPage')),
  flows: lazy(() => import('@/pages/FlowsPage')),
  flowBuilder: lazy(() => import('@/pages/FlowBuilderPage')),
  templates: lazy(() => import('@/pages/TemplatesPage')),
  customers: lazy(() => import('@/pages/CustomersPage')),
  leads: lazy(() => import('@/pages/LeadsPage')),
  companyLeads: lazy(() => import('@/pages/CompanyLeadsPage')),
  settings: lazy(() => import('@/pages/SettingsPage')),
  users: lazy(() => import('@/pages/UsersPage')),
  plans: lazy(() => import('@/pages/PlansPage')),
  auditLogs: lazy(() => import('@/pages/AuditLogsPage')),
  apiCredentials: () => <Navigate to={`${ROUTES.SETTINGS}?tab=whatsapp`} replace />,
};

/** Shown for routes in the config that don't have a page component yet. */
const NotBuiltYet = () => (
  <p className="py-24 text-center text-sm text-ink-3">This page hasn’t been built yet.</p>
);

const PageFallback = () => (
  <div className="flex justify-center py-24 text-ink-3">
    <Spinner size="lg" label="Loading page" />
  </div>
);

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path={ROUTES.LOGIN} element={<LoginPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route index element={<Navigate to={ROUTES.DASHBOARD} replace />} />
            {APP_ROUTES.map(({ key, path }) => {
              const Page = PAGES[key] ?? NotBuiltYet;
              return (
                <Route
                  key={key}
                  path={path}
                  element={
                    <RoleRoute routeKey={key}>
                      <Suspense fallback={<PageFallback />}>
                        <Page />
                      </Suspense>
                    </RoleRoute>
                  }
                />
              );
            })}
            <Route path={ROUTES.FORBIDDEN} element={<ForbiddenPage embedded />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
