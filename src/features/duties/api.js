import { apiClient } from '../../lib/apiClient';

export async function fetchStaffDuties() {
  const { data } = await apiClient.get('/api/v1/staff-duties');
  return data;
}

export async function createStaffDuty(payload) {
  const { data } = await apiClient.post('/api/v1/staff-duties', payload);
  return data;
}

export async function updateStaffDuty(dutyId, payload) {
  const { data } = await apiClient.patch(`/api/v1/staff-duties/${dutyId}`, payload);
  return data;
}

export async function deleteStaffDuty(dutyId) {
  await apiClient.delete(`/api/v1/staff-duties/${dutyId}`);
}

export async function fetchDutyRoster() {
  const { data } = await apiClient.get('/api/v1/duty-roster');
  return data;
}

export async function createDutyRosterEntry(payload) {
  const { data } = await apiClient.post('/api/v1/duty-roster', payload);
  return data;
}

export async function deleteDutyRosterEntry(id) {
  await apiClient.delete(`/api/v1/duty-roster/${id}`);
}
