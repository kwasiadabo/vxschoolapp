import { apiClient } from '../../lib/apiClient';

export async function fetchIssues(status) {
  const { data } = await apiClient.get('/api/v1/issues', { params: status ? { status } : {} });
  return data;
}

export async function fetchIssue(id) {
  const { data } = await apiClient.get(`/api/v1/issues/${id}`);
  return data;
}

export async function addIssueMessage(id, body) {
  const { data } = await apiClient.post(`/api/v1/issues/${id}/messages`, { body });
  return data;
}

export async function updateIssueStatus(id, status) {
  const { data } = await apiClient.patch(`/api/v1/issues/${id}`, { status });
  return data;
}

export async function fetchOpenIssueCount() {
  const { data } = await apiClient.get('/api/v1/issues', { params: { status: 'OPEN' } });
  return data.length;
}
