import { apiClient } from '../../lib/apiClient';

export async function fetchSchools() {
  const { data } = await apiClient.get('/api/platform/schools');
  return data;
}

export async function provisionSchool({ logoFile, ...fields }) {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value) formData.append(key, value);
  });
  if (logoFile) {
    formData.append('logo', logoFile);
  }

  const { data } = await apiClient.post('/api/platform/schools', formData);
  return data;
}

export async function updateSchool(schoolId, { logoFile, ...fields }) {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value) formData.append(key, value);
  });
  if (logoFile) {
    formData.append('logo', logoFile);
  }

  const { data } = await apiClient.patch(`/api/platform/schools/${schoolId}`, formData);
  return data;
}

export async function setSchoolStatus(schoolId, status) {
  const { data } = await apiClient.patch(`/api/platform/schools/${schoolId}/status`, { status });
  return data;
}

export async function fetchTenantDetail(schoolId) {
  const { data } = await apiClient.get(`/api/platform/schools/${schoolId}`);
  return data;
}

export async function updateStudentPopulation(schoolId, studentPopulation) {
  const { data } = await apiClient.patch(`/api/platform/schools/${schoolId}/population`, { studentPopulation });
  return data;
}

export async function blockSchool(schoolId, note) {
  const { data } = await apiClient.post(`/api/platform/schools/${schoolId}/block`, { note });
  return data;
}

export async function suspendSchool(schoolId, note) {
  const { data } = await apiClient.post(`/api/platform/schools/${schoolId}/suspend`, { note });
  return data;
}

export async function deactivateSchool(schoolId, note) {
  const { data } = await apiClient.post(`/api/platform/schools/${schoolId}/deactivate`, { note });
  return data;
}

export async function reactivateSchool(schoolId, note) {
  const { data } = await apiClient.post(`/api/platform/schools/${schoolId}/reactivate`, { note });
  return data;
}

export async function fetchRevenueAnalytics() {
  const { data } = await apiClient.get('/api/platform/analytics/revenue');
  return data;
}

export async function fetchTenantHealthAnalytics() {
  const { data } = await apiClient.get('/api/platform/analytics/tenant-health');
  return data;
}

export async function fetchUsageAnalytics() {
  const { data } = await apiClient.get('/api/platform/analytics/usage');
  return data;
}

export async function runReminderSweepNow() {
  const { data } = await apiClient.post('/api/platform/reminders/run-now');
  return data;
}

export async function fetchPlatformStatutorySettings() {
  const { data } = await apiClient.get('/api/platform/statutory-settings');
  return data;
}

export async function setSsnitRate(payload) {
  const { data } = await apiClient.post('/api/platform/statutory-settings/ssnit-rate', payload);
  return data;
}

export async function setPayeTaxBands(payload) {
  const { data } = await apiClient.post('/api/platform/statutory-settings/paye-tax-bands', payload);
  return data;
}
