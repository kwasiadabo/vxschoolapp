import { apiClient } from '../../lib/apiClient';

export async function fetchUsers() {
  const { data } = await apiClient.get('/api/v1/users');
  return data;
}

export async function setUserStatus(userId, status) {
  const { data } = await apiClient.patch(`/api/v1/users/${userId}/status`, { status });
  return data;
}

export async function resetUserPassword(userId) {
  const { data } = await apiClient.post(`/api/v1/users/${userId}/reset-password`);
  return data;
}

export async function updateUserRoles(userId, roles) {
  const { data } = await apiClient.patch(`/api/v1/users/${userId}/roles`, { roles });
  return data;
}

export async function fetchRolePermissions() {
  const { data } = await apiClient.get('/api/v1/role-permissions');
  return data;
}

export async function updateRolePermissions(permissions) {
  const { data } = await apiClient.put('/api/v1/role-permissions', { permissions });
  return data;
}

export async function fetchRoles() {
  const { data } = await apiClient.get('/api/v1/roles');
  return data;
}

export async function createRole(payload) {
  const { data } = await apiClient.post('/api/v1/roles', payload);
  return data;
}

export async function deleteRole(roleId) {
  await apiClient.delete(`/api/v1/roles/${roleId}`);
}
