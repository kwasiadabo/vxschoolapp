import { apiClient } from '../../lib/apiClient';

export async function fetchSalaryStructure(staffId) {
  const { data } = await apiClient.get(`/api/v1/staff/${staffId}/salary-structure`);
  return data;
}

export async function setSalaryStructure(staffId, payload) {
  const { data } = await apiClient.post(`/api/v1/staff/${staffId}/salary-structure`, payload);
  return data;
}

export async function fetchPayrollRuns() {
  const { data } = await apiClient.get('/api/v1/payroll-runs');
  return data;
}

export async function fetchPayrollRun(id) {
  const { data } = await apiClient.get(`/api/v1/payroll-runs/${id}`);
  return data;
}

export async function createPayrollRun(payload) {
  const { data } = await apiClient.post('/api/v1/payroll-runs', payload);
  return data;
}

export async function approvePayrollRun(id) {
  const { data } = await apiClient.post(`/api/v1/payroll-runs/${id}/approve`);
  return data;
}

export async function payPayrollRun(id, payload) {
  const { data } = await apiClient.post(`/api/v1/payroll-runs/${id}/pay`, payload);
  return data;
}

export async function recordStatutoryRemittance(payload) {
  const { data } = await apiClient.post('/api/v1/statutory-remittances', payload);
  return data;
}

export async function fetchStatutoryRemittancesForRun(payrollRunId) {
  const { data } = await apiClient.get(`/api/v1/payroll-runs/${payrollRunId}/statutory-remittances`);
  return data;
}

export async function fetchPayslip(id) {
  const { data } = await apiClient.get(`/api/v1/payslips/${id}`);
  return data;
}

export async function emailPayslip(id) {
  const { data } = await apiClient.post(`/api/v1/payslips/${id}/email`);
  return data;
}

export async function emailPayrollRunPayslips(id) {
  const { data } = await apiClient.post(`/api/v1/payroll-runs/${id}/email-payslips`);
  return data;
}

export async function fetchMyPayslips() {
  const { data } = await apiClient.get('/api/v1/my/payslips');
  return data;
}

export async function fetchStatutorySettings() {
  const { data } = await apiClient.get('/api/v1/payroll/statutory-settings');
  return data;
}

export async function fetchPayrollAnalytics({ from, to, runIds } = {}) {
  const { data } = await apiClient.get('/api/v1/payroll/analytics', {
    params: {
      from: from || undefined,
      to: to || undefined,
      runIds: runIds?.length ? runIds.join(',') : undefined,
    },
  });
  return data;
}
