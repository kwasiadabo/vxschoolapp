import { apiClient } from '../../lib/apiClient';

export async function fetchAnnouncements() {
  const { data } = await apiClient.get('/api/v1/announcements');
  return data;
}

export async function createAnnouncement(payload) {
  const { data } = await apiClient.post('/api/v1/announcements', payload);
  return data;
}

export async function updateAnnouncement(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/announcements/${id}`, payload);
  return data;
}

export async function deleteAnnouncement(id) {
  await apiClient.delete(`/api/v1/announcements/${id}`);
}
