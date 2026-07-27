import { apiClient } from '../../lib/apiClient';

export async function fetchPlans() {
  const { data } = await apiClient.get('/api/v1/billing/plans');
  return data;
}

export async function startTrial() {
  const { data } = await apiClient.post('/api/v1/billing/start-trial');
  return data;
}

export async function fetchMyTier() {
  const { data } = await apiClient.get('/api/v1/billing/my-tier');
  return data;
}

export async function initializePayment() {
  const { data } = await apiClient.post('/api/v1/billing/initialize');
  return data;
}

export async function fetchMyTraining() {
  const { data } = await apiClient.get('/api/v1/billing/my-training');
  return data;
}

export async function initializeTrainingPayment() {
  const { data } = await apiClient.post('/api/v1/billing/initialize-training');
  return data;
}

export async function verifyPayment(reference) {
  const { data } = await apiClient.get(`/api/v1/billing/verify/${encodeURIComponent(reference)}`);
  return data;
}

export async function fetchPaymentHistory() {
  const { data } = await apiClient.get('/api/v1/billing/payment-history');
  return data;
}

export async function fetchPaymentReceipt(paymentId) {
  const { data } = await apiClient.get(`/api/v1/billing/payments/${paymentId}/receipt`, { responseType: 'blob' });
  return data;
}
