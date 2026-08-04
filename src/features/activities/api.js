import { apiClient } from '../../lib/apiClient';

export async function fetchActivities(levelId) {
  const { data } = await apiClient.get('/api/v1/activities', { params: levelId ? { levelId } : {} });
  return data;
}

export async function createActivity(payload) {
  const { data } = await apiClient.post('/api/v1/activities', payload);
  return data;
}

export async function updateActivity(activityId, payload) {
  const { data } = await apiClient.patch(`/api/v1/activities/${activityId}`, payload);
  return data;
}

export async function deleteActivity(activityId) {
  await apiClient.delete(`/api/v1/activities/${activityId}`);
}

export async function fetchRatingGrid(params) {
  const { data } = await apiClient.get('/api/v1/activities/rating-grid', { params });
  return data;
}

export async function saveRating(payload) {
  const { data } = await apiClient.put('/api/v1/activities/ratings', payload);
  return data;
}

export async function confirmRatings(payload) {
  const { data } = await apiClient.post('/api/v1/activities/ratings/confirm', payload);
  return data;
}

export async function reopenRatings(payload) {
  const { data } = await apiClient.post('/api/v1/activities/ratings/reopen', payload);
  return data;
}

export async function fetchDailyLogGrid(params) {
  const { data } = await apiClient.get('/api/v1/activities/daily-log', { params });
  return data;
}

export async function saveDailyLogEntry(payload) {
  const { data } = await apiClient.put('/api/v1/activities/daily-log', payload);
  return data;
}
