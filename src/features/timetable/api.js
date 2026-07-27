import { apiClient } from '../../lib/apiClient';

export async function fetchTimetablePeriods() {
  const { data } = await apiClient.get('/api/v1/timetable-periods');
  return data;
}

export async function createTimetablePeriod(payload) {
  const { data } = await apiClient.post('/api/v1/timetable-periods', payload);
  return data;
}

export async function updateTimetablePeriod(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/timetable-periods/${id}`, payload);
  return data;
}

export async function deleteTimetablePeriod(id) {
  await apiClient.delete(`/api/v1/timetable-periods/${id}`);
}

export async function fetchClassTimetable(classId) {
  const { data } = await apiClient.get('/api/v1/timetable', { params: { classId } });
  return data;
}

export async function saveClassTimetable(payload) {
  const { data } = await apiClient.put('/api/v1/timetable', payload);
  return data;
}
