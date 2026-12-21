import axios from 'axios';
import { clearStoredAuth, getStoredToken } from './authStorage';

export const resolveApiConfiguration = (env) => {
  const configuredUrl = env.VITE_API_URL?.trim();
  if (env.PROD && !configuredUrl) {
    return {
      baseURL: undefined,
      error: 'API configuration error: set VITE_API_URL to the deployed API URL.',
    };
  }
  return {
    baseURL: configuredUrl || 'http://localhost:5000/api',
    error: '',
  };
};

export const apiConfiguration = resolveApiConfiguration(import.meta.env);

const api = axios.create({
  baseURL: apiConfiguration.baseURL,
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || '';
    const isAuthCall = url.includes('/auth/');
    const isSessionVerification = url.split('?')[0].endsWith('/auth/me');
    if (err.response?.status === 401 && (!isAuthCall || isSessionVerification)) {
      clearStoredAuth();
      if (!isAuthCall) window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const errMsg = (err) =>
  err.response?.data?.errors?.join(', ') ||
  err.response?.data?.message ||
  'Something went wrong';

export default api;