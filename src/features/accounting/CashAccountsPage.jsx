import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  fetchCashAccounts, createCashAccount, updateCashAccount, fetchCashTransfers, createCashTransfer,
} from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { exportRowsAsCsv } from '../../lib/exportCsv';
import { EyeIcon, BankIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];

const KIND_LABELS = { CASH: 'Cash', BANK: 'Bank', MOBILE_MONEY: 'Mobile money' };

const emptyAccountForm = {
  name: '', kind: 'BANK', bankName: '', accountNumber: '', openingBalance: '',
};

const emptyTransferForm = {
  fromCashAccountId: '', toCashAccountId: '', amount: '', transferDate: new Date().toISOString().slice(0, 10), reference: '',
};

// Every named cash/bank/mobile-money account the school actually holds
// money in — the GL posting target for every fee/levy/admission payment
// and expense/payroll payout. Each row here has its own auto-provisioned
// GL account (see accounting/service.js#createCashAccount) so its balance
// and statement are always a live query over JournalLine, never a stored
// number that can drift.
export function CashAccountsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();
  const [accountForm, setAccountForm] = useState(emptyAccountForm);
  const [transferForm, setTransferForm] = useState(emptyTransferForm);

  const { data: cashAccounts = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['cash-accounts'],
    queryFn: () => fetchCashAccounts(),
  });

  const { data: transfers = EMPTY_ARRAY } = useQuery({
    queryKey: ['cash-transfers'],
    queryFn: fetchCashTransfers,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['cash-accounts'] });
    queryClient.invalidateQueries({ queryKey: ['cash-accounts', 'active'] });
    queryClient.invalidateQueries({ queryKey: ['cash-transfers'] });
  };

  const createMutation = useMutation({
    mutationFn: (payload) => createCashAccount(payload),
    onSuccess: () => {
      invalidate();
      setAccountForm(emptyAccountForm);
      toast.success('Cash account added.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to add cash account.')),
  });

  const transferMutation = useMutation({
    mutationFn: (payload) => createCashTransfer(payload),
    onSuccess: () => {
      invalidate();
      setTransferForm(emptyTransferForm);
      toast.success('Transfer recorded.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to record transfer.')),
  });

  const setOnlineDefaultMutation = useMutation({
    mutationFn: (id) => updateCashAccount(id, { isOnlineDefault: true }),
    onSuccess: () => {
      invalidate();
      toast.success('Online payments will now post to this account.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update online payments account.')),
  });

  const handleAddAccount = (e) => {
    e.preventDefault();
    if (!accountForm.name.trim()) return;
    createMutation.mutate({
      name: accountForm.name.trim(),
      kind: accountForm.kind,
      bankName: accountForm.bankName || undefined,
      accountNumber: accountForm.accountNumber || undefined,
      openingBalancePesewas: accountForm.openingBalance ? Math.round(Number(accountForm.openingBalance) * 100) : 0,
    });
  };

  const handleTransfer = (e) => {
    e.preventDefault();
    const amountPesewas = Math.round(Number(transferForm.amount) * 100);
    if (!transferForm.fromCashAccountId || !transferForm.toCashAccountId || !amountPesewas) return;
    transferMutation.mutate({
      fromCashAccountId: transferForm.fromCashAccountId,
      toCashAccountId: transferForm.toCashAccountId,
      amountPesewas,
      transferDate: transferForm.transferDate,
      reference: transferForm.reference || undefined,
    });
  };

  const handleExportCsv = () => exportRowsAsCsv({
    filename: 'cash-accounts',
    columns: [
      { label: 'Name', accessor: (a) => a.name },
      { label: 'Kind', accessor: (a) => KIND_LABELS[a.kind] },
      { label: 'Bank', accessor: (a) => a.bankName || '' },
      { label: 'Account number', accessor: (a) => a.accountNumber || '' },
      { label: 'Balance (GHS)', accessor: (a) => (a.balancePesewas / 100).toFixed(2) },
    ],
    rows: cashAccounts,
  });

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><BankIcon /></span>
        <div>
          <h2>Cash &amp; Bank Accounts</h2>
          <p className="page-subhead">
            Every account the school actually holds money in — petty cash, bank accounts, mobile money wallets. Balances
            update automatically from every fee, levy, admission, expense, and payroll transaction. Add a new account
            here before recording anything against it, and export the full list to CSV any time.
          </p>
        </div>
        <button
          type="button"
          className="page-header-toggle"
          onClick={() => setHeaderExpanded((v) => !v)}
          aria-expanded={headerExpanded}
          aria-label={headerExpanded ? 'Collapse header' : 'Expand header'}
        >
          <ChevronIcon open={headerExpanded} />
        </button>
      </div>

      <PageCard>
        <PageCard.Header>
      <form className="inline-form" onSubmit={handleAddAccount}>
        <div className="form-field">
          <label htmlFor="cash-account-name">Name</label>
          <input
            id="cash-account-name"
            placeholder="e.g. GCB Main Account"
            value={accountForm.name}
            onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })}
            disabled={createMutation.isPending}
          />
        </div>
        <div className="form-field">
          <label htmlFor="cash-account-kind">Kind</label>
          <select
            id="cash-account-kind"
            value={accountForm.kind}
            onChange={(e) => setAccountForm({ ...accountForm, kind: e.target.value })}
            disabled={createMutation.isPending}
          >
            {Object.entries(KIND_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="cash-account-bank">Bank name (optional)</label>
          <input
            id="cash-account-bank"
            value={accountForm.bankName}
            onChange={(e) => setAccountForm({ ...accountForm, bankName: e.target.value })}
            disabled={createMutation.isPending}
          />
        </div>
        <div className="form-field">
          <label htmlFor="cash-account-number">Account number (optional)</label>
          <input
            id="cash-account-number"
            value={accountForm.accountNumber}
            onChange={(e) => setAccountForm({ ...accountForm, accountNumber: e.target.value })}
            disabled={createMutation.isPending}
          />
        </div>
        <div className="form-field">
          <label htmlFor="cash-account-opening">Opening balance (GH₵, optional)</label>
          <input
            id="cash-account-opening"
            type="number"
            min="0"
            step="0.01"
            value={accountForm.openingBalance}
            onChange={(e) => setAccountForm({ ...accountForm, openingBalance: e.target.value })}
            disabled={createMutation.isPending}
          />
        </div>
        <button type="submit" disabled={createMutation.isPending || !accountForm.name.trim()}>
          Add account
        </button>
      </form>
          <div className="page-header-actions">
            <button type="button" onClick={handleExportCsv} disabled={cashAccounts.length === 0}>Export CSV</button>
          </div>
        </PageCard.Header>

        <PageCard.Body flush>
      {isLoading ? <p style={{ padding: '24px' }}>Loading…</p> : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>#</th><th>Name</th><th>Kind</th><th>Bank / account #</th><th className="cell-amount">Balance</th><th>Online payments</th><th></th></tr>
            </thead>
            <tbody>
              {cashAccounts.map((account, index) => (
                <tr key={account.id}>
                  <td className="cell-muted">{index + 1}</td>
                  <td>{account.name}{!account.isActive ? ' (inactive)' : ''}</td>
                  <td className="cell-muted">{KIND_LABELS[account.kind]}</td>
                  <td className="cell-muted">
                    {[account.bankName, account.accountNumber].filter(Boolean).join(' · ') || '—'}
                  </td>
                  <td className="cell-amount"><strong>{formatGHS(account.balancePesewas)}</strong></td>
                  <td>
                    {account.isOnlineDefault ? (
                      <span className="cell-muted">Default</span>
                    ) : (
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => setOnlineDefaultMutation.mutate(account.id)}
                        disabled={setOnlineDefaultMutation.isPending || !account.isActive}
                        title="Parent mobile money/card fee payments will post here"
                      >
                        Use for online payments
                      </button>
                    )}
                  </td>
                  <td>
                    <div className="row-actions">
                      <Link
                        to={`/admin/accounting/cash-accounts/${account.id}/statement`}
                        className="row-icon-btn row-icon-btn-view"
                        aria-label={`View statement for ${account.name}`}
                        title="Statement"
                      >
                        <EyeIcon />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
              {cashAccounts.length === 0 && (
                <tr><td colSpan={7} className="cell-muted">No cash accounts yet — add one above.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
        </PageCard.Body>
      </PageCard>

      <PageCard>
        <PageCard.Header>
        <h4>Transfer between accounts</h4>
        <form className="inline-form" onSubmit={handleTransfer}>
          <div className="form-field">
            <label htmlFor="transfer-from">From</label>
            <select
              id="transfer-from"
              className="account-select"
              value={transferForm.fromCashAccountId}
              onChange={(e) => setTransferForm({ ...transferForm, fromCashAccountId: e.target.value })}
              disabled={transferMutation.isPending}
            >
              <option value="">Select…</option>
              {cashAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="transfer-to">To</label>
            <select
              id="transfer-to"
              className="account-select"
              value={transferForm.toCashAccountId}
              onChange={(e) => setTransferForm({ ...transferForm, toCashAccountId: e.target.value })}
              disabled={transferMutation.isPending}
            >
              <option value="">Select…</option>
              {cashAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="transfer-amount">Amount (GH₵)</label>
            <input
              id="transfer-amount"
              type="number"
              min="0"
              step="0.01"
              value={transferForm.amount}
              onChange={(e) => setTransferForm({ ...transferForm, amount: e.target.value })}
              disabled={transferMutation.isPending}
            />
          </div>
          <div className="form-field">
            <label htmlFor="transfer-date">Date</label>
            <DatePicker
              id="transfer-date"
              value={transferForm.transferDate}
              onChange={(e) => setTransferForm({ ...transferForm, transferDate: e.target.value })}
              disabled={transferMutation.isPending}
            />
          </div>
          <div className="form-field">
            <label htmlFor="transfer-reference">Reference (optional)</label>
            <input
              id="transfer-reference"
              value={transferForm.reference}
              onChange={(e) => setTransferForm({ ...transferForm, reference: e.target.value })}
              disabled={transferMutation.isPending}
            />
          </div>
          <button
            type="submit"
            disabled={transferMutation.isPending || !transferForm.fromCashAccountId || !transferForm.toCashAccountId || !transferForm.amount}
          >
            Record transfer
          </button>
        </form>
        </PageCard.Header>

        <PageCard.Body flush>
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>#</th><th>Date</th><th>From</th><th>To</th><th className="cell-amount">Amount</th><th>Reference</th></tr>
            </thead>
            <tbody>
              {transfers.map((t, index) => (
                <tr key={t.id}>
                  <td className="cell-muted">{index + 1}</td>
                  <td>{formatDate(t.transferDate)}</td>
                  <td>{t.fromCashAccount?.name}</td>
                  <td>{t.toCashAccount?.name}</td>
                  <td className="cell-amount">{formatGHS(t.amountPesewas)}</td>
                  <td className="cell-muted">{t.reference || '—'}</td>
                </tr>
              ))}
              {transfers.length === 0 && (
                <tr><td colSpan={6} className="cell-muted">No transfers recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
