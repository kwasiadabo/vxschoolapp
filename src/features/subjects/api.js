import { apiClient } from '../../lib/apiClient';

export async function fetchSubjects() {
  const { data } = await apiClient.get('/api/v1/subjects');
  return data;
}

export async function createSubject(payload) {
  const { data } = await apiClient.post('/api/v1/subjects', payload);
  return data;
}

export async function updateSubject(subjectId, payload) {
  const { data } = await apiClient.patch(`/api/v1/subjects/${subjectId}`, payload);
  return data;
}

export async function deleteSubject(subjectId) {
  await apiClient.delete(`/api/v1/subjects/${subjectId}`);
}
