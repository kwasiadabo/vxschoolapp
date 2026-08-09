import { apiClient } from '../../lib/apiClient';

function toFormData({ photoFile, ...fields }) {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value) formData.append(key, value);
  });
  if (photoFile) {
    formData.append('photo', photoFile);
  }
  return formData;
}

export async function fetchStudents(status) {
  const { data } = await apiClient.get('/api/v1/students', { params: status ? { status } : undefined });
  return data;
}

export async function createStudent(payload) {
  const { data } = await apiClient.post('/api/v1/students', toFormData(payload));
  return data;
}

export async function updateStudent(studentId, payload) {
  const { data } = await apiClient.patch(`/api/v1/students/${studentId}`, toFormData(payload));
  return data;
}

export async function setStudentStatus(studentId, payload) {
  const { data } = await apiClient.patch(`/api/v1/students/${studentId}/status`, payload);
  return data;
}

export async function setStudentDiscount(studentId, payload) {
  const { data } = await apiClient.patch(`/api/v1/students/${studentId}/discount`, payload);
  return data;
}

export async function setStudentSelfDismissal(studentId, payload) {
  const { data } = await apiClient.patch(`/api/v1/students/${studentId}/self-dismissal`, payload);
  return data;
}

export async function recordAdmissionPayment(studentId, payload) {
  const { data } = await apiClient.post(`/api/v1/students/${studentId}/admission-payment`, payload);
  return data;
}

export async function fetchClassAssignments(params) {
  const { data } = await apiClient.get('/api/v1/student-class-assignments', { params });
  return data;
}

export async function assignStudentToClass(payload) {
  const { data } = await apiClient.post('/api/v1/student-class-assignments', payload);
  return data;
}

export async function removeClassAssignment(id) {
  await apiClient.delete(`/api/v1/student-class-assignments/${id}`);
}

export async function promoteStudents(payload) {
  const { data } = await apiClient.post('/api/v1/student-class-assignments/promote', payload);
  return data;
}

export async function fetchPromotionPreview() {
  const { data } = await apiClient.get('/api/v1/promotion-preview');
  return data;
}

export async function confirmPromotion(payload) {
  const { data } = await apiClient.post('/api/v1/promotion-confirm', payload);
  return data;
}

export async function graduateStudents(payload) {
  const { data } = await apiClient.post('/api/v1/students/graduate', payload);
  return data;
}

export async function fetchPromotionBatches() {
  const { data } = await apiClient.get('/api/v1/promotion-batches');
  return data;
}

export async function fetchPromotionBatchDetail(id) {
  const { data } = await apiClient.get(`/api/v1/promotion-batches/${id}`);
  return data;
}

export async function createParentLogin(studentId, relationship) {
  const { data } = await apiClient.post(`/api/v1/students/${studentId}/parents/${relationship}/create-login`);
  return data;
}

export async function resetParentLoginPassword(studentId, relationship) {
  const { data } = await apiClient.post(`/api/v1/students/${studentId}/parents/${relationship}/reset-login-password`);
  return data;
}

export async function fetchUpcomingBirthdays(days) {
  const { data } = await apiClient.get('/api/v1/students/upcoming-birthdays', { params: days ? { days } : undefined });
  return data;
}

export async function sendBirthdayMessage(studentId, payload) {
  const { data } = await apiClient.post(`/api/v1/students/${studentId}/birthday-message`, payload);
  return data;
}

export async function fetchStudentFullHistory(studentId) {
  const { data } = await apiClient.get(`/api/v1/students/${studentId}/full-history`);
  return data;
}

export async function fetchAdmissionPaymentsReport(params) {
  const { data } = await apiClient.get('/api/v1/admission-payments', { params });
  return data;
}
