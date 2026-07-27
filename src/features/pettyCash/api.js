import { apiClient } from '../../lib/apiClient';

export async function fetchPettyCashFund() {
  const { data } = await apiClient.get('/api/v1/petty-cash/fund');
  return data;
}

export async function setUpPettyCashFund(payload) {
  const { data } = await apiClient.post('/api/v1/petty-cash/fund', payload);
  return data;
}

export async function updatePettyCashFund(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/petty-cash/fund/${id}`, payload);
  return data;
}

export async function topUpPettyCashFund(payload) {
  const { data } = await apiClient.post('/api/v1/petty-cash/fund/top-up', payload);
  return data;
}

export async function fetchPettyCashVouchers(params = {}) {
  const { data } = await apiClient.get('/api/v1/petty-cash/vouchers', { params });
  return data;
}

export async function recordPettyCashDisbursement(payload) {
  const { data } = await apiClient.post('/api/v1/petty-cash/vouchers', payload);
  return data;
}

export async function voidPettyCashVoucher(id, payload) {
  const { data } = await apiClient.post(`/api/v1/petty-cash/vouchers/${id}/void`, payload);
  return data;
}

export async function fetchPettyCashReplenishments() {
  const { data } = await apiClient.get('/api/v1/petty-cash/replenishments');
  return data;
}

export async function recordPettyCashReplenishment(payload) {
  const { data } = await apiClient.post('/api/v1/petty-cash/replenishments', payload);
  return data;
}
