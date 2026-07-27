import { apiClient } from '../../lib/apiClient';

export async function fetchInventoryItems() {
  const { data } = await apiClient.get('/api/v1/inventory-items');
  return data;
}

export async function createInventoryItem(payload) {
  const { data } = await apiClient.post('/api/v1/inventory-items', payload);
  return data;
}

export async function updateInventoryItem(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/inventory-items/${id}`, payload);
  return data;
}

export async function deleteInventoryItem(id) {
  await apiClient.delete(`/api/v1/inventory-items/${id}`);
}

export async function restockInventoryItem(id, payload) {
  const { data } = await apiClient.post(`/api/v1/inventory-items/${id}/restock`, payload);
  return data;
}

export async function fetchStockMovements(id) {
  const { data } = await apiClient.get(`/api/v1/inventory-items/${id}/movements`);
  return data;
}

export async function fetchInventoryRequests(params = {}) {
  const { data } = await apiClient.get('/api/v1/inventory-requests', { params });
  return data;
}

export async function createInventoryRequest(payload) {
  const { data } = await apiClient.post('/api/v1/inventory-requests', payload);
  return data;
}

export async function updateInventoryRequest(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/inventory-requests/${id}`, payload);
  return data;
}

export async function deleteInventoryRequest(id) {
  await apiClient.delete(`/api/v1/inventory-requests/${id}`);
}

export async function approveInventoryRequest(id) {
  const { data } = await apiClient.post(`/api/v1/inventory-requests/${id}/approve`);
  return data;
}

export async function rejectInventoryRequest(id, payload) {
  const { data } = await apiClient.post(`/api/v1/inventory-requests/${id}/reject`, payload);
  return data;
}

export async function issueInventoryRequest(id) {
  const { data } = await apiClient.post(`/api/v1/inventory-requests/${id}/issue`);
  return data;
}

export async function fetchInventoryAnalytics(params) {
  const { data } = await apiClient.get('/api/v1/inventory-requests/analytics', { params });
  return data;
}

export async function fetchInventoryReport(params = {}) {
  const { data } = await apiClient.get('/api/v1/inventory-requests/report', { params });
  return data;
}
