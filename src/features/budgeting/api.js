import { apiClient } from '../../lib/apiClient';

export async function fetchBudgets() {
  const { data } = await apiClient.get('/api/v1/budgets');
  return data;
}

export async function fetchBudget(id) {
  const { data } = await apiClient.get(`/api/v1/budgets/${id}`);
  return data;
}

export async function createBudget(payload) {
  const { data } = await apiClient.post('/api/v1/budgets', payload);
  return data;
}

export async function approveBudget(id) {
  const { data } = await apiClient.post(`/api/v1/budgets/${id}/approve`);
  return data;
}

export async function fetchBudgetVsActual(id) {
  const { data } = await apiClient.get(`/api/v1/budgets/${id}/vs-actual`);
  return data;
}
