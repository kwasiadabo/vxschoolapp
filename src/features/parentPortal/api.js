import { apiClient } from '../../lib/apiClient';

export async function fetchChildren() {
  const { data } = await apiClient.get('/api/v1/parent/children');
  return data;
}

export async function fetchChildReportCard(studentId, termId) {
  const { data } = await apiClient.get(`/api/v1/parent/children/${studentId}/report-cards`, { params: { termId } });
  return data;
}

export async function fetchChildBills(studentId) {
  const { data } = await apiClient.get(`/api/v1/parent/children/${studentId}/bills`);
  return data;
}

export async function initializeFeePayment(studentId) {
  const { data } = await apiClient.post(`/api/v1/parent/children/${studentId}/bills/pay`);
  return data;
}

export async function verifyFeePayment(reference) {
  const { data } = await apiClient.get(`/api/v1/parent/billing/verify/${reference}`);
  return data;
}

export async function fetchChildLevies(studentId) {
  const { data } = await apiClient.get(`/api/v1/parent/children/${studentId}/levies`);
  return data;
}

export async function fetchChildFinancialStatement(studentId, params) {
  const { data } = await apiClient.get(`/api/v1/parent/children/${studentId}/financial-statement`, { params });
  return data;
}

export async function fetchChildAttendance(studentId, termId) {
  const { data } = await apiClient.get(`/api/v1/parent/children/${studentId}/attendance`, { params: { termId } });
  return data;
}

export async function fetchChildDailyActivities(studentId, termId) {
  const { data } = await apiClient.get(`/api/v1/parent/children/${studentId}/creche-activities`, { params: { termId } });
  return data;
}

export async function fetchChildIncidents(studentId) {
  const { data } = await apiClient.get(`/api/v1/parent/children/${studentId}/incidents`);
  return data;
}

export async function fetchChildSickBayVisits(studentId) {
  const { data } = await apiClient.get(`/api/v1/parent/children/${studentId}/sick-bay-visits`);
  return data;
}

export async function fetchChildMedicationLogs(studentId) {
  const { data } = await apiClient.get(`/api/v1/parent/children/${studentId}/medication-logs`);
  return data;
}

export async function fetchChildTransport(studentId) {
  const { data } = await apiClient.get(`/api/v1/parent/children/${studentId}/transport`);
  return data;
}

export async function fetchChildTransportHistory(studentId, params) {
  const { data } = await apiClient.get(`/api/v1/parent/children/${studentId}/transport-history`, { params });
  return data;
}

export async function fetchChildLiveTransport(studentId) {
  const { data } = await apiClient.get(`/api/v1/parent/children/${studentId}/live-transport`);
  return data;
}

export async function fetchParentAnnouncements() {
  const { data } = await apiClient.get('/api/v1/parent/announcements');
  return data;
}

export async function fetchParentNewsletters() {
  const { data } = await apiClient.get('/api/v1/parent/newsletters');
  return data;
}

export async function fetchParentIssues() {
  const { data } = await apiClient.get('/api/v1/parent/issues');
  return data;
}

export async function createParentIssue(payload) {
  const { data } = await apiClient.post('/api/v1/parent/issues', payload);
  return data;
}

export async function fetchParentIssue(id) {
  const { data } = await apiClient.get(`/api/v1/parent/issues/${id}`);
  return data;
}

export async function addParentIssueMessage(id, body) {
  const { data } = await apiClient.post(`/api/v1/parent/issues/${id}/messages`, { body });
  return data;
}
