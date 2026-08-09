import { apiClient } from '../../lib/apiClient';

export async function generateBills(payload) {
  const { data } = await apiClient.post('/api/v1/bills/generate', payload);
  return data;
}

export async function previewBillGeneration(payload) {
  const { data } = await apiClient.post('/api/v1/bills/preview', payload);
  return data;
}

export async function fetchBills(params = {}) {
  const { data } = await apiClient.get('/api/v1/bills', { params });
  return data;
}

export async function fetchBillAnalytics(params) {
  const { data } = await apiClient.get('/api/v1/bills/analytics', { params });
  return data;
}

export async function confirmBill(id) {
  const { data } = await apiClient.post(`/api/v1/bills/${id}/confirm`);
  return data;
}

export async function confirmBills(billIds) {
  const { data } = await apiClient.post('/api/v1/bills/confirm-batch', { billIds });
  return data;
}

export async function emailBills(billIds) {
  const { data } = await apiClient.post('/api/v1/bills/email', { billIds });
  return data;
}

export async function addBillItem(billId, payload) {
  const { data } = await apiClient.post(`/api/v1/bills/${billId}/items`, payload);
  return data;
}

export async function removeBillItem(billItemId) {
  await apiClient.delete(`/api/v1/bill-items/${billItemId}`);
}

export async function fetchStudentLedger(studentId) {
  const { data } = await apiClient.get(`/api/v1/students/${studentId}/ledger`);
  return data;
}

export async function fetchStudentFinancialStatement(studentId, params = {}) {
  const { data } = await apiClient.get(`/api/v1/students/${studentId}/financial-statement`, { params });
  return data;
}

export async function recordBillPayment(studentId, payload) {
  const { data } = await apiClient.post(`/api/v1/students/${studentId}/bill-payments`, payload);
  return data;
}

export async function deleteBillPayment(id) {
  await apiClient.delete(`/api/v1/bill-payments/${id}`);
}

export async function fetchBillPaymentReceipt(id) {
  const { data } = await apiClient.get(`/api/v1/bill-payments/${id}/receipt`, { responseType: 'blob' });
  return data;
}

export async function fetchBillPayments(params = {}) {
  const { data } = await apiClient.get('/api/v1/bill-payments', { params });
  return data;
}

export async function updateBillPayment(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/bill-payments/${id}`, payload);
  return data;
}

export async function fetchBillPaymentRevisions(id) {
  const { data } = await apiClient.get(`/api/v1/bill-payments/${id}/revisions`);
  return data;
}

export async function fetchPaymentAnalytics(params) {
  const { data } = await apiClient.get('/api/v1/bill-payments/analytics', { params });
  return data;
}

export async function fetchDebtors(params = {}) {
  const { data } = await apiClient.get('/api/v1/debtors', { params });
  return data;
}

export async function sendDebtReminders(payload) {
  const { data } = await apiClient.post('/api/v1/debtors/send-reminders', payload);
  return data;
}
