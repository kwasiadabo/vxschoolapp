import { apiClient } from '../../lib/apiClient';

export async function fetchSchoolSettings() {
  const { data } = await apiClient.get('/api/v1/school-settings');
  return data;
}

export async function updateSchoolSettings(payload) {
  const { data } = await apiClient.patch('/api/v1/school-settings', payload);
  return data;
}
