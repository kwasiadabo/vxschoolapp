import { apiClient } from '../../lib/apiClient';

export async function fetchStaff(status) {
  const { data } = await apiClient.get('/api/v1/staff', { params: status ? { status } : undefined });
  return data;
}

export async function createStaffMember(payload) {
  const { data } = await apiClient.post('/api/v1/staff', payload);
  return data;
}

export async function updateStaffMember(staffId, payload) {
  const { data } = await apiClient.patch(`/api/v1/staff/${staffId}`, payload);
  return data;
}

export async function deleteStaffMember(staffId) {
  await apiClient.delete(`/api/v1/staff/${staffId}`);
}

export async function separateStaffMember(staffId, payload) {
  const { data } = await apiClient.patch(`/api/v1/staff/${staffId}/separate`, payload);
  return data;
}

export async function reactivateStaffMember(staffId) {
  const { data } = await apiClient.post(`/api/v1/staff/${staffId}/reactivate`);
  return data;
}

export async function fetchUnlinkedUsers() {
  const { data } = await apiClient.get('/api/v1/staff/unlinked-users');
  return data;
}

export async function createStaffLogin(staffId, roles) {
  const { data } = await apiClient.post(`/api/v1/staff/${staffId}/create-login`, { roles });
  return data;
}

export async function resetStaffLoginPassword(staffId) {
  const { data } = await apiClient.post(`/api/v1/staff/${staffId}/reset-login-password`);
  return data;
}

export async function linkStaffToUser(staffId, userId) {
  const { data } = await apiClient.post(`/api/v1/staff/${staffId}/link-user`, { userId });
  return data;
}

export async function fetchStaffDocuments(staffId) {
  const { data } = await apiClient.get(`/api/v1/staff/${staffId}/documents`);
  return data;
}

export async function createStaffDocument(staffId, { file, ...fields }) {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value) formData.append(key, value);
  });
  if (file) {
    formData.append('file', file);
  }
  const { data } = await apiClient.post(`/api/v1/staff/${staffId}/documents`, formData);
  return data;
}

export async function deleteStaffDocument(staffId, documentId) {
  await apiClient.delete(`/api/v1/staff/${staffId}/documents/${documentId}`);
}

export async function fetchStaffAppraisals(staffId) {
  const { data } = await apiClient.get(`/api/v1/staff/${staffId}/appraisals`);
  return data;
}

export async function createStaffAppraisal(staffId, payload) {
  const { data } = await apiClient.post(`/api/v1/staff/${staffId}/appraisals`, payload);
  return data;
}

export async function deleteStaffAppraisal(staffId, appraisalId) {
  await apiClient.delete(`/api/v1/staff/${staffId}/appraisals/${appraisalId}`);
}

export async function fetchStaffAttritionAnalytics({ from, to } = {}) {
  const { data } = await apiClient.get('/api/v1/staff/attrition-analytics', {
    params: { from, to },
  });
  return data;
}

export async function fetchMyLeaveRequests() {
  const { data } = await apiClient.get('/api/v1/staff/my-leave-requests');
  return data;
}

export async function createMyLeaveRequest(payload) {
  const { data } = await apiClient.post('/api/v1/staff/my-leave-requests', payload);
  return data;
}

export async function fetchStaffLeaveRequests(staffId) {
  const { data } = await apiClient.get(`/api/v1/staff/${staffId}/leave-requests`);
  return data;
}

export async function updateLeaveRequestStatus(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/staff/leave-requests/${id}`, payload);
  return data;
}
