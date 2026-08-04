import { apiClient } from '../../lib/apiClient';

export async function fetchPublicSchool(code) {
  const { data } = await apiClient.get(`/api/v1/onboarding/schools/${code}`);
  return data;
}
