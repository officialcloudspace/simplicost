// =============================================================
// API Service — Axios instance with auth + refresh interceptors
// =============================================================

import axios from 'axios';
import toast from 'react-hot-toast';

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Request interceptor ──────────────────────────────────────
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;

  const orgId = localStorage.getItem('currentOrgId');
  if (orgId) config.headers['X-Org-Id'] = orgId;

  return config;
});

// ── Response interceptor (handles 401 + token refresh) ──────
let isRefreshing    = false;
let failedQueue     = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach(p => error ? p.reject(error) : p.resolve(token));
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;

    if (error.response?.status === 401 && !original._retry) {
      const refreshToken = localStorage.getItem('refreshToken');

      if (!refreshToken) {
        clearAuth();
        window.location.href = '/login';
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token) => { original.headers.Authorization = `Bearer ${token}`; resolve(api(original)); },
            reject,
          });
        });
      }

      original._retry  = true;
      isRefreshing     = true;

      try {
        const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken });
        const { accessToken, refreshToken: newRefresh } = data.data;

        localStorage.setItem('accessToken',  accessToken);
        localStorage.setItem('refreshToken', newRefresh);

        api.defaults.headers.Authorization = `Bearer ${accessToken}`;
        original.headers.Authorization     = `Bearer ${accessToken}`;

        processQueue(null, accessToken);
        return api(original);
      } catch (refreshError) {
        processQueue(refreshError, null);
        clearAuth();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    // Show error toast for non-auth errors
    const msg = error.response?.data?.message;
    if (msg && error.response?.status !== 401) {
      toast.error(msg);
    }

    return Promise.reject(error);
  },
);

const clearAuth = () => {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('currentOrgId');
};

// ── Auth ─────────────────────────────────────────────────────
export const authApi = {
  register: (data)  => api.post('/auth/register', data),
  login:    (data)  => api.post('/auth/login', data),
  refresh:  (token) => api.post('/auth/refresh', { refreshToken: token }),
  logout:   (token) => api.post('/auth/logout', { refreshToken: token }),
  me:       ()      => api.get('/auth/me'),
};

// ── Parts ────────────────────────────────────────────────────
export const partsApi = {
  list:        (params) => api.get('/parts', { params }),
  get:         (id)     => api.get(`/parts/${id}`),
  create:      (data)   => api.post('/parts', data),
  update:      (id, data) => api.patch(`/parts/${id}`, data),
  delete:      (id)     => api.delete(`/parts/${id}`),
  recalculate: (id, lmePrices) => api.post(`/parts/${id}/recalculate`, { lmePrices }),
};

// ── BOM ──────────────────────────────────────────────────────
export const bomApi = {
  get:        (partId)          => api.get(`/bom/${partId}`),
  getMaterials:(params)         => api.get('/bom/materials', { params }),
  addItems:   (partId, items)   => api.post(`/bom/${partId}/items`, { items }),
  updateItem: (partId, itemId, quantity) => api.patch(`/bom/${partId}/items/${itemId}`, { quantity }),
  removeItem: (partId, itemId) => api.delete(`/bom/${partId}/items/${itemId}`),
};

// ── Routing ──────────────────────────────────────────────────
export const routingApi = {
  get:          (partId)           => api.get(`/routing/${partId}`),
  getWorkCenters:(params)          => api.get('/routing/work-centers', { params }),
  addItem:      (partId, data)     => api.post(`/routing/${partId}/items`, data),
  updateItem:   (partId, itemId, data) => api.patch(`/routing/${partId}/items/${itemId}`, data),
  removeItem:   (partId, itemId)   => api.delete(`/routing/${partId}/items/${itemId}`),
};

// ── Versions ─────────────────────────────────────────────────
export const versionsApi = {
  listOrgAll: (params)           => api.get('/versions/org/all', { params }),
  list:       (partId, params)   => api.get(`/versions/${partId}`, { params }),
  save:       (partId, data)     => api.post(`/versions/${partId}`, data),
  restore:    (partId, versionId)=> api.post(`/versions/${partId}/${versionId}/restore`),
};

// ── Analytics ────────────────────────────────────────────────
export const analyticsApi = {
  dashboard:      () => api.get('/analytics/dashboard'),
  costBreakdown:  () => api.get('/analytics/cost-breakdown'),
  materialUsage:  () => api.get('/analytics/material-usage'),
  operationUsage: () => api.get('/analytics/operation-usage'),
  costTrend:      (params) => api.get('/analytics/cost-trend', { params }),
};

// ── LME ──────────────────────────────────────────────────────
export const lmeApi = {
  getPrices:     ()     => api.get('/lme/prices'),
  getHistory:    (days) => api.get('/lme/history', { params: { days } }),
  setOverride:   (data) => api.post('/lme/override', data),
  removeOverride:(metal)=> api.delete(`/lme/override/${metal}`),
};

// ── Org ──────────────────────────────────────────────────────
export const orgApi = {
  getMyOrgs:        ()               => api.get('/orgs/me'),
  get:              (orgId)          => api.get(`/orgs/${orgId}`),
  update:           (orgId, data)    => api.patch(`/orgs/${orgId}`, data),
  getMembers:       (orgId)          => api.get(`/orgs/${orgId}/members`),
  updateMemberRole: (orgId, userId, role) => api.patch(`/orgs/${orgId}/members/${userId}/role`, { role }),
  removeMember:     (orgId, userId)  => api.delete(`/orgs/${orgId}/members/${userId}`),
  invite:           (orgId, data)    => api.post(`/orgs/${orgId}/invite`, data),
  acceptInvite:     (token)          => api.post(`/orgs/accept-invite/${token}`),
  updateFeatures:   (orgId, flags)   => api.patch(`/orgs/${orgId}/features`, { featureFlags: flags }),
};

// ── User ─────────────────────────────────────────────────────
export const userApi = {
  updateProfile:   (data) => api.patch('/users/me', data),
  changePassword:  (data) => api.post('/users/me/change-password', data),
};

// ── Export ───────────────────────────────────────────────────
export const exportApi = {
  bom:          (partId, format = 'csv') => api.get(`/export/bom/${partId}`, { params: { format }, responseType: format === 'csv' ? 'blob' : 'json' }),
  routing:      (partId, format = 'csv') => api.get(`/export/routing/${partId}`, { params: { format }, responseType: format === 'csv' ? 'blob' : 'json' }),
  costAnalysis: (partId)  => api.get(`/export/cost-analysis/${partId}`),
  allParts:     (format = 'csv') => api.get('/export/parts', { params: { format }, responseType: format === 'csv' ? 'blob' : 'json' }),
};

// Helper: trigger browser download from blob response
export const downloadBlob = (response, filename) => {
  const url  = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href  = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

export default api;
