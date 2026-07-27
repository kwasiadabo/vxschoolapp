import { apiClient } from '../../lib/apiClient';

export async function fetchFixedAssets(params = {}) {
  const { data } = await apiClient.get('/api/v1/fixed-assets', { params });
  return data;
}

export async function fetchFixedAsset(id) {
  const { data } = await apiClient.get(`/api/v1/fixed-assets/${id}`);
  return data;
}

export async function createFixedAsset(payload) {
  const { data } = await apiClient.post('/api/v1/fixed-assets', payload);
  return data;
}

export async function disposeFixedAsset(id, payload) {
  const { data } = await apiClient.post(`/api/v1/fixed-assets/${id}/dispose`, payload);
  return data;
}

export async function runDepreciation(payload) {
  const { data } = await apiClient.post('/api/v1/fixed-assets/depreciation-runs', payload);
  return data;
}
