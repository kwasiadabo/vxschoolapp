import { apiClient } from '../../lib/apiClient';

export async function login(email, password) {
  const { data } = await apiClient.post('/api/v1/auth/login', { email, password });
  return data;
}

export async function forgotPassword(email) {
  const { data } = await apiClient.post('/api/v1/auth/forgot-password', { email });
  return data;
}

export async function resetPassword(token, password) {
  const { data } = await apiClient.post('/api/v1/auth/reset-password', { token, password });
  return data;
}

export async function changePassword(currentPassword, password) {
  const { data } = await apiClient.post('/api/v1/auth/change-password', { currentPassword, password });
  return data;
}
