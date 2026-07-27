import { apiClient } from '../../lib/apiClient';

export async function fetchNewsletters() {
  const { data } = await apiClient.get('/api/v1/newsletters');
  return data;
}

export async function createNewsletter(payload) {
  const { data } = await apiClient.post('/api/v1/newsletters', payload);
  return data;
}

export async function updateNewsletter(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/newsletters/${id}`, payload);
  return data;
}

export async function deleteNewsletter(id) {
  await apiClient.delete(`/api/v1/newsletters/${id}`);
}
