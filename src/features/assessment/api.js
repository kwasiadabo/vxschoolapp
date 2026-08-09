import { apiClient } from '../../lib/apiClient';

export async function fetchMyAssignments() {
  const { data } = await apiClient.get('/api/v1/assessment/my-assignments');
  return data;
}

export async function fetchAssessmentGrid(params) {
  const { data } = await apiClient.get('/api/v1/assessment/grid', { params });
  return data;
}

export async function createAssessmentItem(payload) {
  const { data } = await apiClient.post('/api/v1/assessment/items', payload);
  return data;
}

export async function updateAssessmentItem(itemId, payload) {
  const { data } = await apiClient.patch(`/api/v1/assessment/items/${itemId}`, payload);
  return data;
}

export async function deleteAssessmentItem(itemId) {
  await apiClient.delete(`/api/v1/assessment/items/${itemId}`);
}

export async function upsertScore({ itemId, studentId, rawScore }) {
  const { data } = await apiClient.put(`/api/v1/assessment/scores/${itemId}/${studentId}`, { rawScore });
  return data;
}

export async function fetchExamGrid(params) {
  const { data } = await apiClient.get('/api/v1/assessment/exam-grid', { params });
  return data;
}

export async function saveExamScore(payload) {
  const { data } = await apiClient.put('/api/v1/assessment/exam-scores', payload);
  return data;
}

export async function updateExamScoreEffort(payload) {
  const { data } = await apiClient.patch('/api/v1/assessment/exam-scores/effort', payload);
  return data;
}

export async function confirmExamScores(payload) {
  const { data } = await apiClient.post('/api/v1/assessment/exam-scores/confirm', payload);
  return data;
}

export async function reopenExamScores(payload) {
  const { data } = await apiClient.post('/api/v1/assessment/exam-scores/reopen', payload);
  return data;
}

export async function fetchGradingSettings() {
  const { data } = await apiClient.get('/api/v1/grading-settings');
  return data;
}

export async function updateGradingWeights(payload) {
  const { data } = await apiClient.put('/api/v1/grading-settings/weights', payload);
  return data;
}

export async function updateGradeBands(bands) {
  const { data } = await apiClient.put('/api/v1/grading-settings/grade-bands', { bands });
  return data;
}

export async function updateClassworkSource(payload) {
  const { data } = await apiClient.put('/api/v1/grading-settings/classwork-source', payload);
  return data;
}

export async function updateAssessmentSettings(payload) {
  const { data } = await apiClient.put('/api/v1/grading-settings/assessment', payload);
  return data;
}

export async function fetchExamAnalytics(params) {
  const { data } = await apiClient.get('/api/v1/assessment/analytics', { params });
  return data;
}

export async function fetchMyExamAnalytics(params) {
  const { data } = await apiClient.get('/api/v1/assessment/my-analytics', { params });
  return data;
}

export async function fetchStudentSubjectTrend(params) {
  const { data } = await apiClient.get('/api/v1/assessment/student-trend', { params });
  return data;
}
