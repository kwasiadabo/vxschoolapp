import { apiClient } from '../../lib/apiClient';

// Triggers a browser download for an already-fetched blob — same
// createObjectURL + temporary-anchor approach as lib/exportCsv.js, just
// starting from a blob we already have instead of building one from CSV text.
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function downloadImportTemplate(type) {
  const { data } = await apiClient.get(`/api/v1/imports/${type}/template`, { responseType: 'blob' });
  downloadBlob(data, `${type.toLowerCase()}-import-template.xlsx`);
}

export async function previewImport(type, file) {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await apiClient.post(`/api/v1/imports/${type}/preview`, formData);
  return data;
}

export async function confirmImport(importBatchId) {
  const { data } = await apiClient.post(`/api/v1/imports/${importBatchId}/confirm`);
  return data;
}

export async function cancelImport(importBatchId) {
  await apiClient.delete(`/api/v1/imports/${importBatchId}`);
}
