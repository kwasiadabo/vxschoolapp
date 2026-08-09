import { apiClient } from '../../lib/apiClient';

export async function fetchGateLogToday(params) {
  const { data } = await apiClient.get('/api/v1/gate-log/today', { params });
  return data;
}

export async function verifyGateLogScan(payload) {
  const { data } = await apiClient.post('/api/v1/gate-log/verify-scan', payload);
  return data;
}

export async function checkInStudent(payload) {
  const { data } = await apiClient.post('/api/v1/gate-log/check-in', payload);
  return data;
}

export async function checkOutStudent(payload) {
  const { data } = await apiClient.post('/api/v1/gate-log/check-out', payload);
  return data;
}

export async function fetchAuthorizedPickupPersons(studentId) {
  const { data } = await apiClient.get(`/api/v1/gate-log/students/${studentId}/authorized-pickup-persons`);
  return data;
}

export async function createAuthorizedPickupPerson(studentId, payload) {
  const { data } = await apiClient.post(`/api/v1/gate-log/students/${studentId}/authorized-pickup-persons`, payload);
  return data;
}

export async function updateAuthorizedPickupPerson(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/gate-log/authorized-pickup-persons/${id}`, payload);
  return data;
}

export async function fetchGateLogDailyReport(params) {
  const { data } = await apiClient.get('/api/v1/gate-log/daily-report', { params });
  return data;
}

export async function fetchGateLogSettings() {
  const { data } = await apiClient.get('/api/v1/gate-log/settings');
  return data;
}

export async function updateGateLogSettings(payload) {
  const { data } = await apiClient.patch('/api/v1/gate-log/settings', payload);
  return data;
}
