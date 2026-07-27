import { apiClient } from '../../lib/apiClient';

export async function fetchStaff() {
  const { data } = await apiClient.get('/api/v1/staff');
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
