import { apiClient } from '../../lib/apiClient';

export async function fetchSchoolSettings() {
  const { data } = await apiClient.get('/api/v1/school-settings');
  return data;
}

export async function updateSchoolSettings(payload) {
  const { data } = await apiClient.patch('/api/v1/school-settings', payload);
  return data;
}

export async function updateHeadteacherSignature(file) {
  const formData = new FormData();
  formData.append('signature', file);
  const { data } = await apiClient.patch('/api/v1/school-settings/signature', formData);
  return data;
}

export async function removeHeadteacherSignature() {
  const formData = new FormData();
  formData.append('remove', 'true');
  const { data } = await apiClient.patch('/api/v1/school-settings/signature', formData);
  return data;
}

export async function updateSchoolLogo(file) {
  const formData = new FormData();
  formData.append('logo', file);
  const { data } = await apiClient.patch('/api/v1/school-settings/logo', formData);
  return data;
}

export async function removeSchoolLogo() {
  const formData = new FormData();
  formData.append('remove', 'true');
  const { data } = await apiClient.patch('/api/v1/school-settings/logo', formData);
  return data;
}

export async function fetchPaymentAccounts(params = {}) {
  const { data } = await apiClient.get('/api/v1/payment-accounts', { params });
  return data;
}

export async function createPaymentAccount(payload) {
  const { data } = await apiClient.post('/api/v1/payment-accounts', payload);
  return data;
}

export async function updatePaymentAccount(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/payment-accounts/${id}`, payload);
  return data;
}
