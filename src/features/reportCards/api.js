import { apiClient } from '../../lib/apiClient';

export async function fetchReportCard(params) {
  const { data } = await apiClient.get('/api/v1/report-cards/generate', { params });
  return data;
}

export async function fetchClassSummary(params) {
  const { data } = await apiClient.get('/api/v1/report-cards/class-summary', { params });
  return data;
}

export async function fetchRemarks(studentId, termId) {
  const { data } = await apiClient.get(`/api/v1/report-cards/${studentId}/${termId}/remarks`);
  return data;
}

export async function updateRemarks(studentId, termId, payload) {
  const { data } = await apiClient.put(`/api/v1/report-cards/${studentId}/${termId}/remarks`, payload);
  return data;
}

export async function updateHeadteacherRemark(studentId, termId, headteacherRemark) {
  const { data } = await apiClient.put(`/api/v1/report-cards/${studentId}/${termId}/headteacher-remark`, { headteacherRemark });
  return data;
}

export async function publishReportCard(studentId, termId) {
  const { data } = await apiClient.post(`/api/v1/report-cards/${studentId}/${termId}/publish`);
  return data;
}

export async function publishClassReportCards(classId, termId) {
  const { data } = await apiClient.post(`/api/v1/report-cards/class/${classId}/${termId}/publish-all`);
  return data;
}

export async function setClassNextTermStartDate(classId, termId, nextTermStartDate) {
  const { data } = await apiClient.put(`/api/v1/report-cards/class/${classId}/${termId}/next-term-start-date`, { nextTermStartDate });
  return data;
}
