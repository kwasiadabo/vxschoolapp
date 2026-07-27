import { apiClient } from '../../lib/apiClient';

export async function fetchSickBayVisits(params) {
  const { data } = await apiClient.get('/api/v1/health/sick-bay-visits', { params });
  return data;
}
export async function createSickBayVisit(payload) {
  const { data } = await apiClient.post('/api/v1/health/sick-bay-visits', payload);
  return data;
}
export async function updateSickBayVisit(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/health/sick-bay-visits/${id}`, payload);
  return data;
}
export async function deleteSickBayVisit(id) {
  await apiClient.delete(`/api/v1/health/sick-bay-visits/${id}`);
}

export async function fetchMedicationLogs(params) {
  const { data } = await apiClient.get('/api/v1/health/medication-logs', { params });
  return data;
}
export async function createMedicationLog(payload) {
  const { data } = await apiClient.post('/api/v1/health/medication-logs', payload);
  return data;
}
export async function updateMedicationLog(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/health/medication-logs/${id}`, payload);
  return data;
}
export async function deleteMedicationLog(id) {
  await apiClient.delete(`/api/v1/health/medication-logs/${id}`);
}

export async function fetchImmunizations(params) {
  const { data } = await apiClient.get('/api/v1/health/immunizations', { params });
  return data;
}
export async function createImmunization(payload) {
  const { data } = await apiClient.post('/api/v1/health/immunizations', payload);
  return data;
}
export async function updateImmunization(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/health/immunizations/${id}`, payload);
  return data;
}
export async function deleteImmunization(id) {
  await apiClient.delete(`/api/v1/health/immunizations/${id}`);
}

export async function fetchHealthAnalytics(params) {
  const { data } = await apiClient.get('/api/v1/health/analytics', { params });
  return data;
}
