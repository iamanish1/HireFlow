import axios from 'axios';
import { expireSession, getSession } from './session.js';

export class ServiceError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const api = axios.create({
  baseURL: (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/+$/, ''),
  timeout: 12000,
  headers: { Accept: 'application/json' },
});
api.interceptors.request.use((config) => {
  const session = getSession();
  if (session?.token) config.headers.Authorization = 'Bearer ' + session.token;
  return config;
});
api.interceptors.response.use(({ data }) => data, (error) => {
  const status = error.response?.status ?? 503;
  if (status === 401 && !error.config?.url?.endsWith('/auth/login')) expireSession();
  return Promise.reject(new ServiceError(status, error.response?.data?.message ?? 'The service is unavailable. Try again.'));
});
