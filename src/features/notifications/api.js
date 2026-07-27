import { apiClient } from '../../lib/apiClient';

export async function fetchNotifications() {
  const { data } = await apiClient.get('/api/v1/notifications');
  return data;
}

export async function markNotificationRead(id) {
  const { data } = await apiClient.post(`/api/v1/notifications/${id}/read`);
  return data;
}

export async function markAllNotificationsRead() {
  const { data } = await apiClient.post('/api/v1/notifications/mark-all-read');
  return data;
}
