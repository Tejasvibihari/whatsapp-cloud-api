import axios from 'axios';
import { sessionStore } from '@/services/authService';

/**
 * HTTP client for the real backend. The mock services in src/services/ don't use it yet;
 * swap a service method's mockRequest(...) call for axiosClient.get/post(...) when the endpoint exists.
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
    return config;
  },
  (error) => Promise.reject(error)
);

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      sessionStore.clear();
      if (window.location.pathname !== '/login') window.location.assign('/login');
    }
    const message =
      error.response?.data?.message || error.message || 'An unexpected error occurred';
    return Promise.reject(new Error(message));
  }
);

export default axiosClient;
