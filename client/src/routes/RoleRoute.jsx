import { useAccess } from '@/hooks/useAccess';
import ForbiddenPage from '@/pages/ForbiddenPage';

/**
 * Renders children only if the current role may open `routeKey` (from config/navigation.js).
 * Shows the 403 page in place, so the URL stays as typed.
 */
export function RoleRoute({ routeKey, children }) {
  const { canSee } = useAccess();
  if (!canSee(routeKey)) return <ForbiddenPage embedded />;
  return children;
}
