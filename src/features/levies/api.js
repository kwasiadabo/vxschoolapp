import { apiClient } from '../../lib/apiClient';

export async function fetchLevies(params = {}) {
  const { data } = await apiClient.get('/api/v1/levies', { params });
  return data;
}

export async function createLevy(payload) {
  const { data } = await apiClient.post('/api/v1/levies', payload);
  return data;
}

export async function fetchLevy(id) {
  const { data } = await apiClient.get(`/api/v1/levies/${id}`);
  return data;
}

export async function updateLevy(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/levies/${id}`, payload);
  return data;
}

export async function closeLevy(id) {
  const { data } = await apiClient.post(`/api/v1/levies/${id}/close`);
  return data;
}

export async function reopenLevy(id) {
  const { data } = await apiClient.post(`/api/v1/levies/${id}/reopen`);
  return data;
}

export async function deleteLevy(id) {
  await apiClient.delete(`/api/v1/levies/${id}`);
}

export async function fetchLevyCollection(id) {
  const { data } = await apiClient.get(`/api/v1/levies/${id}/collection`);
  return data;
}

export async function fetchLevyPeriodReport(id, params = {}) {
  const { data } = await apiClient.get(`/api/v1/levies/${id}/period-report`, { params });
  return data;
}

export async function recordLevyPayment(levyId, studentId, payload) {
  const { data } = await apiClient.post(`/api/v1/levies/${levyId}/students/${studentId}/payments`, payload);
  return data;
}

export async function bulkRecordLevyPayments(levyId, payload) {
  const { data } = await apiClient.post(`/api/v1/levies/${levyId}/bulk-payments`, payload);
  return data;
}

export async function fetchLevyPayments(params = {}) {
  const { data } = await apiClient.get('/api/v1/levy-payments', { params });
  return data;
}

export async function updateLevyPayment(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/levy-payments/${id}`, payload);
  return data;
}

export async function deleteLevyPayment(id) {
  await apiClient.delete(`/api/v1/levy-payments/${id}`);
}

export async function fetchLevyPaymentReceipt(id) {
  const { data } = await apiClient.get(`/api/v1/levy-payments/${id}/receipt`, { responseType: 'blob' });
  return data;
}

export async function fetchLevyPaymentRevisions(id) {
  const { data } = await apiClient.get(`/api/v1/levy-payments/${id}/revisions`);
  return data;
}
