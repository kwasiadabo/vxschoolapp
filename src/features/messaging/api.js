import { apiClient } from '../../lib/apiClient';

export async function previewParentRecipients(params = {}) {
  const { data } = await apiClient.get('/api/v1/messaging/recipients/parents', { params });
  return data;
}

export async function previewTeacherRecipients(params = {}) {
  const { data } = await apiClient.get('/api/v1/messaging/recipients/teachers', { params });
  return data;
}

export async function sendMessage(payload) {
  const { data } = await apiClient.post('/api/v1/messaging/send', payload);
  return data;
}

export async function fetchMessageBatches(params = {}) {
  const { data } = await apiClient.get('/api/v1/messaging/batches', { params });
  return data;
}

export async function fetchMessageBatch(id) {
  const { data } = await apiClient.get(`/api/v1/messaging/batches/${id}`);
  return data;
}
