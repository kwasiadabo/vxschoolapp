import { apiClient } from '../../lib/apiClient';

export async function fetchAcademicYears() {
  const { data } = await apiClient.get('/api/v1/academic-years');
  return data;
}

export async function createAcademicYear(payload) {
  const { data } = await apiClient.post('/api/v1/academic-years', payload);
  return data;
}

export async function updateAcademicYear(academicYearId, payload) {
  const { data } = await apiClient.patch(`/api/v1/academic-years/${academicYearId}`, payload);
  return data;
}

export async function setCurrentAcademicYear(academicYearId, reason) {
  const { data } = await apiClient.patch(`/api/v1/academic-years/${academicYearId}/set-current`, { reason });
  return data;
}

export async function createTerm(academicYearId, payload) {
  const { data } = await apiClient.post(`/api/v1/academic-years/${academicYearId}/terms`, payload);
  return data;
}

export async function updateTerm(termId, payload) {
  const { data } = await apiClient.patch(`/api/v1/terms/${termId}`, payload);
  return data;
}

export async function setCurrentTerm(termId, reason) {
  const { data } = await apiClient.patch(`/api/v1/terms/${termId}/set-current`, { reason });
  return data;
}

export async function fetchCurrentPeriodHistory(entityType) {
  const { data } = await apiClient.get('/api/v1/current-period-history', {
    params: entityType ? { entityType } : undefined,
  });
  return data;
}

export async function fetchTerms(academicYearId) {
  const { data } = await apiClient.get('/api/v1/terms', { params: academicYearId ? { academicYearId } : {} });
  return data;
}

export async function fetchLevels() {
  const { data } = await apiClient.get('/api/v1/levels');
  return data;
}

export async function fetchClasses(levelId) {
  const { data } = await apiClient.get('/api/v1/classes', { params: levelId ? { levelId } : {} });
  return data;
}

export async function createClass(payload) {
  const { data } = await apiClient.post('/api/v1/classes', payload);
  return data;
}

export async function updateClass(classId, payload) {
  const { data } = await apiClient.patch(`/api/v1/classes/${classId}`, payload);
  return data;
}

export async function deleteClass(classId) {
  await apiClient.delete(`/api/v1/classes/${classId}`);
}
