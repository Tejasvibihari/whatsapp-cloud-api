import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';
import { STORAGE_KEYS } from '@/config/app';
import { ROLES } from '@/config/navigation';

/**
 * Authentication API service for Super Admin and Admin roles.
 */
export const authService = {
  async login({ role = ROLES.ADMIN, identifier, password }) {
    const trimmedIdentifier = identifier.trim();

    if (role === ROLES.SUPER_ADMIN) {
      const response = await axiosClient.post(ENDPOINTS.SUPER_ADMIN_LOGIN, {
        email: trimmedIdentifier,
        password,
      });
      const { token, superAdmin, settings } = response.data.data;
      return { token, user: superAdmin, settings };
    }

    const response = await axiosClient.post(ENDPOINTS.ADMIN_LOGIN, {
      identifier: trimmedIdentifier,
      password,
    });
    const { token, admin, settings } = response.data.data;
    return { token, user: admin, settings };
  },

  async fetchProfile(role) {
    const endpoint =
      role === ROLES.SUPER_ADMIN ? ENDPOINTS.SUPER_ADMIN_ME : ENDPOINTS.ADMIN_ME;
    const response = await axiosClient.get(endpoint);
    return response.data.data;
  },

  async logout() {
    sessionStore.clear();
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
