import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { ROLES } from '@/config/navigation';
import { authService, sessionStore } from '@/services/authService';

export const AuthContext = createContext(null);

/**
 * Holds the signed-in session and persists it to localStorage.
 * Read it with useAuth().
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => sessionStore.read());

  const login = useCallback(async (credentials) => {
    const next = await authService.login(credentials);
    sessionStore.write(next);
    setSession(next);
    return next.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      sessionStore.clear();
      setSession(null);
    }
  }, []);

  const updateUser = useCallback((patch) => {
    setSession((s) => {
      if (!s) return s;
      const next = { ...s, user: { ...s.user, ...patch } };
      sessionStore.write(next);
      return next;
    });
  }, []);

  const refreshSession = useCallback(async () => {
    const current = sessionStore.read();
    if (!current?.token || !current?.user?.role) return null;
    try {
      const freshUser = await authService.fetchProfile(current.user.role);
      const next = { ...current, user: { ...current.user, ...freshUser } };
      sessionStore.write(next);
      setSession(next);
      return next.user;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (session?.token && session?.user?.role === ROLES.ADMIN) {
      refreshSession();
    }
    // Only check on initial mount / token change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.token]);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      isAuthenticated: Boolean(session?.token),
      login,
      logout,
      updateUser,
      refreshSession,
    }),
    [session, login, logout, updateUser, refreshSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
