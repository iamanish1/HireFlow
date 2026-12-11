import axios from 'axios';
import { expireSession, getSession } from './session.js';

export class ServiceError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function apiBaseURL(value) {
  const input = value?.trim() || 'http://localhost:5000';
  if (input === '/api') return input;
  let url;
  try {
    url = new URL(input);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.search || url.hash ||
      /\s|VITE_[A-Z0-9_]+=/i.test(input)) throw new Error();
  } catch {
    throw new ServiceError(503, 'Check VITE_API_BASE_URL in client/.env. Put each setting on its own line and restart Vite.', 'configuration');
  }
  return url.origin + url.pathname.replace(/\/+$/, '').replace(/(?:\/api)+$/i, '') + '/api';
}

function readTimeout(value, fallback) {
  const ms = Number(value);
  return Number.isInteger(ms) && ms >= 1000 && ms <= 180000 ? ms : fallback;
}

export const timeouts = {
  chat: readTimeout(import.meta.env.VITE_CHAT_TIMEOUT_MS, 35000),
  upload: readTimeout(import.meta.env.VITE_UPLOAD_TIMEOUT_MS, 60000),
};

const errors = {
  400: 'Check the request and try again.',
  401: 'Your session has expired. Sign in again.',
  403: 'You do not have permission for this action.',
  404: 'The requested record was not found.',
  409: 'This request conflicts with the current record.',
  410: 'This proposal has expired.',
  413: 'The selected file is too large.',
  429: 'Too many requests. Try again shortly.',
  500: 'The server could not complete the request.',
  503: 'The service is temporarily unavailable.',
};

export function normalizeApiError(error) {
  if (error instanceof ServiceError) return error;
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return new ServiceError(504, 'The request timed out. Check the current state before retrying.', 'timeout');
  }
  if (!error.response) {
    return new ServiceError(503, 'Could not reach the HireFlow API. Check that the backend is running and try again.', 'network');
  }
  const { status, data } = error.response;
  const message = typeof data?.message === 'string' ? data.message.trim().slice(0, 500) : '';
  return new ServiceError(status, status !== 500 && message ? message : errors[status] ?? 'The request could not be completed.');
}

export const api = axios.create({
  timeout: 12000,
  headers: { Accept: 'application/json' },
});

api.interceptors.request.use((config) => {
  config.baseURL = apiBaseURL(import.meta.env.VITE_API_BASE_URL);
  const token = getSession()?.token;
  if (token && config.url !== '/auth/login') config.headers.Authorization = 'Bearer ' + token;
  return config;
});

api.interceptors.response.use(({ data }) => data, (error) => {
  const token = getSession()?.token;
  const requestAuth = error.config?.headers?.Authorization;
  if (error.response?.status === 401 && error.config?.url !== '/auth/login' &&
    token && requestAuth === 'Bearer ' + token) {
    expireSession();
  }
  return Promise.reject(normalizeApiError(error));
});
