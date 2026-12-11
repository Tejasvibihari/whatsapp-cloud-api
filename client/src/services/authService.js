import { STORAGE_KEYS } from '@/config/app';
import { mockRequest } from './mock/request';
import { DEMO_ACCOUNTS } from './mock/data/users';

/**
 * Auth API. Real backend swap:
 *   login:  return (await axiosClient.post(ENDPOINTS.AUTH_LOGIN, { identifier, password })).data
 *   logout: await axiosClient.post(ENDPOINTS.AUTH_LOGOUT)
 * Both must resolve to { token, user: { id, name, email, role } }.
 */
export const authService = {
  async login({ identifier, password }) {
    return mockRequest('auth', () => {
      const id = identifier.trim().toLowerCase();
      const account = DEMO_ACCOUNTS.find((a) => a.email === id || a.username === id);
      if (!account || account.password !== password) {
        throw new Error('The username or password is incorrect.');
      }
      const { password: _omit, ...user } = account;
      return { token: `mock.${account.id}.${Date.now().toString(36)}`, user };
    }, { ms: 700 });
  },

  async logout() {
    return mockRequest('auth', undefined, { ms: 150 });
  },
};

/** Session persistence, shared by AuthContext and the axios client. */
export const sessionStore = {
  read() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.session)) ?? null;
    } catch {
      return null;
    }
  },
  write(session) {
    localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
  },
  clear() {
    localStorage.removeItem(STORAGE_KEYS.session);
  },
  token() {
    return this.read()?.token ?? null;
  },
};
