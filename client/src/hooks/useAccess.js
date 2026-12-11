import { useMemo } from 'react';
import { can, canAccessRoute, getNavForRole } from '@/config/navigation';
import { useAuth } from './useAuth';

/**
 * The only way components ask "may this user ...?". Answers come from config/navigation.js.
 *   const { canSee, can } = useAccess();
 *   canSee('apiCredentials')       // route access
 *   can('credentials.rotate')      // in-page action
 */
export function useAccess() {
  const { user } = useAuth();
  const role = user?.role;
  return useMemo(
    () => ({
      role,
      canSee: (routeKey) => canAccessRoute(role, routeKey),
      can: (permission) => can(role, permission),
      nav: getNavForRole(role),
    }),
    [role],
  );
}
