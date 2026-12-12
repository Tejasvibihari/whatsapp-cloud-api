import axios from 'axios';
import { sessionStore } from '@/services/authService';

// Selected Meta account + number (see accountService). Read here directly to
// avoid an import cycle: accountService imports this client.
const readKey = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/**
 * HTTP client for the backend API.
 */
const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosClient.interceptors.request.use(
  (config) => {
    const token = sessionStore.token();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // Which Meta account and phone number the request is about.
    const meta = readKey('relay.meta');
    const account = readKey('relay.account');
    if (meta && !config.headers['X-Meta-Account-Id']) config.headers['X-Meta-Account-Id'] = meta;
    if (account && !config.headers['X-Account-Id']) config.headers['X-Account-Id'] = account;
    return config;
  },
  (error) => Promise.reject(error)
);

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response?.status === 401 &&
      !error.config?.url?.includes('/login')
    ) {
      sessionStore.clear();
      if (window.location.pathname !== '/login') window.location.assign('/login');
    }
    const message =
      error.response?.data?.message || error.message || 'An unexpected error occurred';
    const err = new Error(message);
    err.status = error.response?.status;
    // Field / step level problems, e.g. why a flow cannot be turned on.
    err.errors = error.response?.data?.errors || [];
    return Promise.reject(err);
  }
);

export default axiosClient;
