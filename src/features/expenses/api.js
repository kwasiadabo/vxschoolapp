import { apiClient } from '../../lib/apiClient';

export async function fetchExpenseItems() {
  const { data } = await apiClient.get('/api/v1/expense-items');
  return data;
}

export async function createExpenseItem(payload) {
  const { data } = await apiClient.post('/api/v1/expense-items', payload);
  return data;
}

export async function updateExpenseItem(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/expense-items/${id}`, payload);
  return data;
}

export async function deleteExpenseItem(id) {
  await apiClient.delete(`/api/v1/expense-items/${id}`);
}

export async function fetchExpenseRequests(params = {}) {
  const { data } = await apiClient.get('/api/v1/expense-requests', { params });
  return data;
}

export async function createExpenseRequest(payload) {
  const { data } = await apiClient.post('/api/v1/expense-requests', payload);
  return data;
}

export async function updateExpenseRequest(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/expense-requests/${id}`, payload);
  return data;
}

export async function deleteExpenseRequest(id) {
  await apiClient.delete(`/api/v1/expense-requests/${id}`);
}

export async function approveExpenseRequest(id) {
  const { data } = await apiClient.post(`/api/v1/expense-requests/${id}/approve`);
  return data;
}

export async function markExpenseRequestPaid(id, payload) {
  const { data } = await apiClient.post(`/api/v1/expense-requests/${id}/mark-paid`, payload);
  return data;
}

export async function rejectExpenseRequest(id, payload) {
  const { data } = await apiClient.post(`/api/v1/expense-requests/${id}/reject`, payload);
  return data;
}

export async function fetchExpenseReport(params = {}) {
  const { data } = await apiClient.get('/api/v1/expense-requests/report', { params });
  return data;
}

export async function fetchExpenseAnalytics(params) {
  const { data } = await apiClient.get('/api/v1/expense-requests/analytics', { params });
  return data;
}
