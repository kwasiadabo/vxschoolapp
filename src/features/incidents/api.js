import { apiClient } from '../../lib/apiClient';

export async function fetchIncidents(params) {
  const { data } = await apiClient.get('/api/v1/incidents', { params });
  return data;
}

export async function createIncident(payload) {
  const { data } = await apiClient.post('/api/v1/incidents', payload);
  return data;
}

export async function updateIncident(incidentId, payload) {
  const { data } = await apiClient.patch(`/api/v1/incidents/${incidentId}`, payload);
  return data;
}

export async function setIncidentStatus(incidentId, status) {
  const { data } = await apiClient.patch(`/api/v1/incidents/${incidentId}/status`, { status });
  return data;
}

export async function recordIncidentAction(incidentId, payload) {
  const { data } = await apiClient.patch(`/api/v1/incidents/${incidentId}/action`, payload);
  return data;
}

export async function deleteIncident(incidentId) {
  await apiClient.delete(`/api/v1/incidents/${incidentId}`);
}

export async function fetchIncidentAnalytics(params) {
  const { data } = await apiClient.get('/api/v1/incidents/analytics', { params });
  return data;
}
