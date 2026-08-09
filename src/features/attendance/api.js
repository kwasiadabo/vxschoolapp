import { apiClient } from '../../lib/apiClient';

export async function fetchMyClasses() {
  const { data } = await apiClient.get('/api/v1/attendance/my-classes');
  return data;
}

export async function fetchRegister(params) {
  const { data } = await apiClient.get('/api/v1/attendance/register', { params });
  return data;
}

export async function saveRegister(payload) {
  const { data } = await apiClient.put('/api/v1/attendance/register', payload);
  return data;
}

export async function fetchAttendanceSummary(params) {
  const { data } = await apiClient.get('/api/v1/attendance/summary', { params });
  return data;
}

export async function fetchClassAttendanceReport(params) {
  const { data } = await apiClient.get('/api/v1/attendance/class-report', { params });
  return data;
}

export async function fetchAttendanceAnalytics(params) {
  const { data } = await apiClient.get('/api/v1/attendance/analytics', { params });
  return data;
}

export async function fetchMyAttendanceAnalytics(params) {
  const { data } = await apiClient.get('/api/v1/attendance/my-analytics', { params });
  return data;
}

export async function fetchMyRegisterStatus() {
  const { data } = await apiClient.get('/api/v1/attendance/my-register-status');
  return data;
}

export async function fetchDailyOverview(params) {
  const { data } = await apiClient.get('/api/v1/attendance/daily-overview', { params });
  return data;
}

export async function fetchAttendanceSettings() {
  const { data } = await apiClient.get('/api/v1/attendance/settings');
  return data;
}

export async function updateAttendanceSettings(payload) {
  const { data } = await apiClient.patch('/api/v1/attendance/settings', payload);
  return data;
}
