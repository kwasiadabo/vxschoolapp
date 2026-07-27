import { apiClient } from '../../lib/apiClient';

export async function registerSchool({ logoFile, ...fields }) {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value) formData.append(key, value);
  });
  if (logoFile) {
    formData.append('logo', logoFile);
  }

  const { data } = await apiClient.post('/api/v1/onboarding/schools', formData);
  return data;
}
