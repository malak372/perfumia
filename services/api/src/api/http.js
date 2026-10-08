import axios from 'axios';
import { API_URL } from '../config/env';
import { authStorage } from '../features/auth/auth.storage';

export const http = axios.create({
  baseURL: API_URL,
  timeout: 20000,
});

http.interceptors.request.use((config) => {
  const token = authStorage.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise = null;

http.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const refreshToken = authStorage.getRefreshToken();

    if (
      error.response?.status === 401 &&
      refreshToken &&
      !original?._retry &&
      !String(original?.url || '').includes('/auth/refresh')
    ) {
      original._retry = true;

      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${API_URL}/auth/refresh`, { refreshToken })
            .then((res) => {
              authStorage.saveSession({
                accessToken: res.data.accessToken,
                refreshToken: res.data.refreshToken,
                user: authStorage.getUser(),
              });
              return res.data.accessToken;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const accessToken = await refreshPromise;
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${accessToken}`;
        return http(original);
      } catch {
        authStorage.clear();
        window.location.assign('/login');
      }
    }

    return Promise.reject(error);
  },
);
