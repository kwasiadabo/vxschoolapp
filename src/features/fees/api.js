import { apiClient } from '../../lib/apiClient';

export async function fetchFeeTypes() {
  const { data } = await apiClient.get('/api/v1/fee-types');
  return data;
}

export async function createFeeType(payload) {
  const { data } = await apiClient.post('/api/v1/fee-types', payload);
  return data;
}

export async function updateFeeType(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/fee-types/${id}`, payload);
  return data;
}

export async function deleteFeeType(id) {
  await apiClient.delete(`/api/v1/fee-types/${id}`);
}

export async function fetchFeeAmounts(params = {}) {
  const { data } = await apiClient.get('/api/v1/fee-amounts', { params });
  return data;
}

export async function setFeeAmount(payload) {
  const { data } = await apiClient.post('/api/v1/fee-amounts', payload);
  return data;
}

export async function deleteFeeAmount(id) {
  await apiClient.delete(`/api/v1/fee-amounts/${id}`);
}
