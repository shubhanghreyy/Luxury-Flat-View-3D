import axios from 'axios';
import { useAuth } from '../store/auth';

export const API_URL = import.meta.env.VITE_API_URL || '';

const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 20000 });

api.interceptors.request.use((config) => {
  const token = useAuth.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401 && useAuth.getState().token) {
      useAuth.getState().logout();
      if (window.location.pathname.startsWith('/admin')) window.location.assign('/admin/login');
    }
    return Promise.reject(error);
  }
);

/** Human readable message from an API error. */
export function errorMessage(err, fallback = 'Something went wrong') {
  return err?.response?.data?.error?.message || err?.message || fallback;
}

/** Absolute URL for files served by the API (e.g. /uploads/svg/...) */
export const assetUrl = (p) => (!p ? null : /^https?:/.test(p) ? p : `${API_URL}${p}`);

export default api;
