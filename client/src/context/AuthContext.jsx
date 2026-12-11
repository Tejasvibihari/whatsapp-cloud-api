import { createContext, useCallback, useMemo, useState } from 'react';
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
      const next = { ...s, user: { ...s.user, ...patch } };
      sessionStore.write(next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ user: session?.user ?? null, isAuthenticated: Boolean(session?.token), login, logout, updateUser }),
    [session, login, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
