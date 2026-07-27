import axios from 'axios';

export const apiBaseURL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export const apiClient = axios.create({ baseURL: apiBaseURL });

let accessToken = null;
let refreshToken = null;
let onAuthExpired = () => {};

export function setTokens(tokens) {
  accessToken = tokens?.accessToken || null;
  refreshToken = tokens?.refreshToken || null;
  if (accessToken) {
    localStorage.setItem('vx_access_token', accessToken);
  } else {
    localStorage.removeItem('vx_access_token');
  }
  if (refreshToken) {
    localStorage.setItem('vx_refresh_token', refreshToken);
  } else {
    localStorage.removeItem('vx_refresh_token');
  }
}

export function loadTokens() {
  accessToken = localStorage.getItem('vx_access_token');
  refreshToken = localStorage.getItem('vx_refresh_token');
  return { accessToken, refreshToken };
}

export function setOnAuthExpired(handler) {
  onAuthExpired = handler;
}

apiClient.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

let refreshInFlight = null;

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && refreshToken && !original._retry) {
      original._retry = true;
      try {
        refreshInFlight = refreshInFlight || apiClient.post('/api/v1/auth/refresh', { refreshToken });
        const { data } = await refreshInFlight;
        refreshInFlight = null;
        setTokens(data);
        original.headers.Authorization = `Bearer ${data.accessToken}`;
        return apiClient(original);
      } catch (refreshError) {
        refreshInFlight = null;
        setTokens(null);
        onAuthExpired();
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  },
);
