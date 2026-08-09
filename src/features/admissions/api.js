import { apiClient } from '../../lib/apiClient';

function toFormData(fields) {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (key === 'photoFile') return;
    if (value) formData.append(key, value);
  });
  if (fields.photoFile) {
    formData.append('photo', fields.photoFile);
  }
  return formData;
}

// Public, unauthenticated — no Bearer token is attached (apiClient's
// interceptor sends whatever is in localStorage, which is fine here since
// the backend route itself has no auth gate; see admissions/publicRoutes.js).
export async function submitPublicApplication(schoolCode, payload) {
  const { data } = await apiClient.post(`/api/v1/public/admissions/${schoolCode}/apply`, toFormData(payload));
  return data;
}

export async function fetchPublicApplicantVerification(id) {
  const { data } = await apiClient.get(`/api/v1/public/admissions/applicants/${id}/verify`);
  return data;
}

export async function fetchApplicants(stage) {
  const { data } = await apiClient.get('/api/v1/admissions/applicants', { params: stage ? { stage } : undefined });
  return data;
}

export async function shortlistApplicant(id) {
  const { data } = await apiClient.patch(`/api/v1/admissions/applicants/${id}/shortlist`);
  return data;
}

export async function rejectApplicant(id, notes) {
  const { data } = await apiClient.patch(`/api/v1/admissions/applicants/${id}/reject`, { notes });
  return data;
}

export async function acceptApplicant(id) {
  const { data } = await apiClient.patch(`/api/v1/admissions/applicants/${id}/accept`);
  return data;
}
