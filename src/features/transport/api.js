import { apiClient } from '../../lib/apiClient';

export async function fetchVehicles() {
  const { data } = await apiClient.get('/api/v1/vehicles');
  return data;
}

export async function createVehicle(payload) {
  const { data } = await apiClient.post('/api/v1/vehicles', payload);
  return data;
}

export async function updateVehicle(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/vehicles/${id}`, payload);
  return data;
}

export async function deleteVehicle(id) {
  await apiClient.delete(`/api/v1/vehicles/${id}`);
}

export async function sendPickupAlert(vehicleId) {
  const { data } = await apiClient.post(`/api/v1/vehicles/${vehicleId}/send-pickup-alert`);
  return data;
}

export async function fetchRoutes(params = {}) {
  const { data } = await apiClient.get('/api/v1/transport-routes', { params });
  return data;
}

export async function createRoute(payload) {
  const { data } = await apiClient.post('/api/v1/transport-routes', payload);
  return data;
}

export async function updateRoute(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/transport-routes/${id}`, payload);
  return data;
}

export async function deleteRoute(id) {
  await apiClient.delete(`/api/v1/transport-routes/${id}`);
}

export async function createPickupPoint(payload) {
  const { data } = await apiClient.post('/api/v1/pickup-points', payload);
  return data;
}

export async function updatePickupPoint(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/pickup-points/${id}`, payload);
  return data;
}

export async function deletePickupPoint(id) {
  await apiClient.delete(`/api/v1/pickup-points/${id}`);
}

export async function fetchStudentTransport(params = {}) {
  const { data } = await apiClient.get('/api/v1/student-transport', { params });
  return data;
}

export async function assignStudentTransport(payload) {
  const { data } = await apiClient.post('/api/v1/student-transport', payload);
  return data;
}

export async function withdrawStudentTransport(id) {
  const { data } = await apiClient.post(`/api/v1/student-transport/${id}/withdraw`);
  return data;
}

export async function deleteStudentTransport(id) {
  await apiClient.delete(`/api/v1/student-transport/${id}`);
}

export async function fetchPickupRecord(params) {
  const { data } = await apiClient.get('/api/v1/pickup-records', { params });
  return data;
}

export async function savePickupRecord(payload) {
  const { data } = await apiClient.put('/api/v1/pickup-records', payload);
  return data;
}

export async function fetchStudentPickupHistory(params) {
  const { data } = await apiClient.get('/api/v1/pickup-history', { params });
  return data;
}

export async function fetchDropoffRecord(params) {
  const { data } = await apiClient.get('/api/v1/dropoff-records', { params });
  return data;
}

export async function recordStudentDropoff(payload) {
  const { data } = await apiClient.post('/api/v1/dropoff-records', payload);
  return data;
}

export async function fetchStudentDropoffHistory(params) {
  const { data } = await apiClient.get('/api/v1/dropoff-history', { params });
  return data;
}

export async function fetchDropoffReport(params) {
  const { data } = await apiClient.get('/api/v1/dropoff-report', { params });
  return data;
}

export async function fetchPickupReport(params) {
  const { data } = await apiClient.get('/api/v1/pickup-report', { params });
  return data;
}

export async function fetchDropoffAnalytics(params) {
  const { data } = await apiClient.get('/api/v1/dropoff-analytics', { params });
  return data;
}

export async function previewTransportInvoices(params) {
  const { data } = await apiClient.get('/api/v1/transport-invoices/preview', { params });
  return data;
}

export async function generateTransportInvoices(payload) {
  const { data } = await apiClient.post('/api/v1/transport-invoices/generate', payload);
  return data;
}

export async function fetchTransportInvoices(params = {}) {
  const { data } = await apiClient.get('/api/v1/transport-invoices', { params });
  return data;
}

export async function deleteTransportInvoice(id) {
  await apiClient.delete(`/api/v1/transport-invoices/${id}`);
}

export async function recordTransportPayment(invoiceId, payload) {
  const { data } = await apiClient.post(`/api/v1/transport-invoices/${invoiceId}/payments`, payload);
  return data;
}

export async function fetchTransportPayments(params = {}) {
  const { data } = await apiClient.get('/api/v1/transport-payments', { params });
  return data;
}

export async function fetchTransportDebtors(params = {}) {
  const { data } = await apiClient.get('/api/v1/transport-debtors', { params });
  return data;
}

export async function fetchStudentTransportStatement(studentId, params = {}) {
  const { data } = await apiClient.get(`/api/v1/students/${studentId}/transport-statement`, { params });
  return data;
}

export async function updateTransportPayment(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/transport-payments/${id}`, payload);
  return data;
}

export async function deleteTransportPayment(id) {
  await apiClient.delete(`/api/v1/transport-payments/${id}`);
}

export async function fetchTransportPaymentReceipt(id) {
  const { data } = await apiClient.get(`/api/v1/transport-payments/${id}/receipt`, { responseType: 'blob' });
  return data;
}

export async function fetchTransportPaymentRevisions(id) {
  const { data } = await apiClient.get(`/api/v1/transport-payments/${id}/revisions`);
  return data;
}

export async function fetchTransportBillingReport(params = {}) {
  const { data } = await apiClient.get('/api/v1/transport-billing-report', { params });
  return data;
}
