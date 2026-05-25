import axios from 'axios';

// In production (IIS), VITE_API_URL = 'http://10.164.16.18:4098'
// In development, leave blank — Vite proxy handles /api → localhost:4000
const BASE = import.meta.env.VITE_API_URL ?? '';

export const api = axios.create({ baseURL: `${BASE}/api` });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);
