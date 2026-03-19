import axios from 'axios';
import { auth } from '@/lib/firebase';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

// Mutable tenant ref — set by AuthProvider after login
let _tenantId: string | null = null;

export function setTenantId(id: string | null) {
  _tenantId = id;
}

export function getTenantId(): string {
  if (!_tenantId) throw new Error('tenantId not set — user may not be authenticated');
  return _tenantId;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Dynamically add x-tenant-id header and Authorization token on every request
apiClient.interceptors.request.use(async (config) => {
  if (_tenantId) {
    config.headers['x-tenant-id'] = _tenantId;
  }

  const user = auth.currentUser;
  if (user) {
    const idToken = await user.getIdToken();
    config.headers['Authorization'] = `Bearer ${idToken}`;
  }

  return config;
});

// Response interceptor: handle 401 with token refresh + retry
let isRefreshing = false;

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If 401 and we haven't already retried this request
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      const user = auth.currentUser;
      if (user && !isRefreshing) {
        isRefreshing = true;
        try {
          await user.getIdToken(true); // Force refresh
          isRefreshing = false;
          return apiClient.request(originalRequest);
        } catch {
          isRefreshing = false;
          // Token refresh failed — redirect to login
          window.location.href = '/login';
          return Promise.reject(error);
        }
      }
    }

    console.error('API Error:', error.response?.data || error.message);
    return Promise.reject(error);
  }
);
