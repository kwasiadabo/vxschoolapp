import { apiClient } from '../../lib/apiClient';

export async function fetchAccounts(params = {}) {
  const { data } = await apiClient.get('/api/v1/accounts', { params });
  return data;
}

export async function createAccount(payload) {
  const { data } = await apiClient.post('/api/v1/accounts', payload);
  return data;
}

export async function updateAccount(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/accounts/${id}`, payload);
  return data;
}

export async function fetchCashAccounts(params = {}) {
  const { data } = await apiClient.get('/api/v1/cash-accounts', { params });
  return data;
}

export async function createCashAccount(payload) {
  const { data } = await apiClient.post('/api/v1/cash-accounts', payload);
  return data;
}

export async function updateCashAccount(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/cash-accounts/${id}`, payload);
  return data;
}

export async function fetchCashAccountStatement(id, params = {}) {
  const { data } = await apiClient.get(`/api/v1/cash-accounts/${id}/statement`, { params });
  return data;
}

export async function fetchCashTransfers() {
  const { data } = await apiClient.get('/api/v1/cash-transfers');
  return data;
}

export async function createCashTransfer(payload) {
  const { data } = await apiClient.post('/api/v1/cash-transfers', payload);
  return data;
}

export async function fetchBankTransactions(params = {}) {
  const { data } = await apiClient.get('/api/v1/bank-transactions', { params });
  return data;
}

export async function createBankTransaction(payload) {
  const { data } = await apiClient.post('/api/v1/bank-transactions', payload);
  return data;
}

export async function voidBankTransaction(id, payload) {
  const { data } = await apiClient.post(`/api/v1/bank-transactions/${id}/void`, payload);
  return data;
}

export async function fetchBankReconciliations(params = {}) {
  const { data } = await apiClient.get('/api/v1/bank-reconciliations', { params });
  return data;
}

export async function startBankReconciliation(payload) {
  const { data } = await apiClient.post('/api/v1/bank-reconciliations', payload);
  return data;
}

export async function fetchBankReconciliationWorksheet(id) {
  const { data } = await apiClient.get(`/api/v1/bank-reconciliations/${id}`);
  return data;
}

export async function setBankReconciliationClearedLines(id, journalLineIds) {
  const { data } = await apiClient.patch(`/api/v1/bank-reconciliations/${id}/cleared-lines`, { journalLineIds });
  return data;
}

export async function completeBankReconciliation(id) {
  const { data } = await apiClient.post(`/api/v1/bank-reconciliations/${id}/complete`);
  return data;
}

export async function cancelBankReconciliation(id) {
  await apiClient.delete(`/api/v1/bank-reconciliations/${id}`);
}

export async function fetchBankReconciliationReport(id) {
  const { data } = await apiClient.get(`/api/v1/bank-reconciliations/${id}/report`);
  return data;
}

export async function fetchJournalEntries(params = {}) {
  const { data } = await apiClient.get('/api/v1/journal-entries', { params });
  return data;
}

export async function fetchJournalEntry(id) {
  const { data } = await apiClient.get(`/api/v1/journal-entries/${id}`);
  return data;
}

export async function createJournalEntry(payload) {
  const { data } = await apiClient.post('/api/v1/journal-entries', payload);
  return data;
}

export async function updateJournalEntry(id, payload) {
  const { data } = await apiClient.patch(`/api/v1/journal-entries/${id}`, payload);
  return data;
}

export async function fetchGeneralLedger(accountId, params = {}) {
  const { data } = await apiClient.get(`/api/v1/accounting/general-ledger/${accountId}`, { params });
  return data;
}

export async function fetchTrialBalance(params = {}) {
  const { data } = await apiClient.get('/api/v1/accounting/trial-balance', { params });
  return data;
}

export async function fetchIncomeStatement(params = {}) {
  const { data } = await apiClient.get('/api/v1/accounting/income-statement', { params });
  return data;
}

export async function fetchBalanceSheet(params = {}) {
  const { data } = await apiClient.get('/api/v1/accounting/balance-sheet', { params });
  return data;
}

export async function fetchCashFlowStatement(params = {}) {
  const { data } = await apiClient.get('/api/v1/accounting/cash-flow-statement', { params });
  return data;
}

export async function fetchApAging() {
  const { data } = await apiClient.get('/api/v1/accounting/ap-aging');
  return data;
}

export async function fetchReversalsReport(params = {}) {
  const { data } = await apiClient.get('/api/v1/accounting/reversals-report', { params });
  return data;
}
