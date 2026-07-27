import { apiClient } from '../../lib/apiClient';

export async function fetchSubjectTeachers() {
  const { data } = await apiClient.get('/api/v1/subject-teachers');
  return data;
}

export async function assignSubjectTeacher(payload) {
  const { data } = await apiClient.post('/api/v1/subject-teachers', payload);
  return data;
}

export async function removeSubjectTeacher(id) {
  await apiClient.delete(`/api/v1/subject-teachers/${id}`);
}

export async function fetchClassTeachers() {
  const { data } = await apiClient.get('/api/v1/class-teachers');
  return data;
}

export async function addClassTeacher(payload) {
  const { data } = await apiClient.post('/api/v1/class-teachers', payload);
  return data;
}

export async function removeClassTeacher(id) {
  await apiClient.delete(`/api/v1/class-teachers/${id}`);
}
