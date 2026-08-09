import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchAccounts, fetchCashAccounts, fetchBankTransactions, createBankTransaction,
} from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { exportRowsAsCsv } from '../../lib/exportCsv';
import { VoidBankTransactionModal } from './VoidBankTransactionModal';
import { CloseIcon, SwapIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];

const TYPE_LABELS = { DEPOSIT: 'Deposit', WITHDRAWAL: 'Withdrawal' };

const emptyForm = {
  cashAccountId: '',
  type: 'DEPOSIT',
  amount: '',
  transactionDate: new Date().toISOString().slice(0, 10),
  contraAccountId: '',
  counterparty: '',
  reference: '',
  chequeNumber: '',
  chequeDate: '',
  notes: '',
};

// Money moving between a bank account and an external party — the sibling
// of Cash Transfer, which instead moves money between two of the school's
// own cash accounts. A deposit debits the bank account and credits whatever
// contra account the money actually came from (Cash on Hand, an Income
// account, ...); a withdrawal does the reverse. See
// accounting/service.js#createBankTransaction for the posting logic.
export function BankTransactionsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [voidingTransaction, setVoidingTransaction] = useState(null);

  const { data: cashAccounts = EMPTY_ARRAY } = useQuery({
    queryKey: ['cash-accounts'],
    queryFn: () => fetchCashAccounts(),
  });
  const bankAccounts = useMemo(() => cashAccounts.filter((a) => a.kind === 'BANK' && a.isActive), [cashAccounts]);

  const { data: accounts = EMPTY_ARRAY } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => fetchAccounts({ isActive: true }),
  });
  const contraAccountOptions = useMemo(() => accounts.filter((a) => !a.isCashAccount), [accounts]);

  const { data: transactions = EMPTY_ARRAY, isLoading, isError, error } = useQuery({
    queryKey: ['bank-transactions'],
    queryFn: () => fetchBankTransactions(),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['bank-transactions'] });
    queryClient.invalidateQueries({ queryKey: ['cash-accounts'] });
    queryClient.invalidateQueries({ queryKey: ['cash-accounts', 'active'] });
    queryClient.invalidateQueries({ queryKey: ['bank-reconciliations'] });
  };

  const createMutation = useMutation({
    mutationFn: (payload) => createBankTransaction(payload),
    onSuccess: () => {
      invalidate();
      setForm({ ...emptyForm, cashAccountId: form.cashAccountId });
      toast.success('Transaction recorded.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to record transaction.')),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const amountPesewas = Math.round(Number(form.amount) * 100);
    if (!form.cashAccountId || !form.contraAccountId || !amountPesewas) return;
    createMutation.mutate({
      cashAccountId: form.cashAccountId,
      type: form.type,
      amountPesewas,
      transactionDate: form.transactionDate,
      contraAccountId: form.contraAccountId,
      counterparty: form.counterparty || undefined,
      reference: form.reference || undefined,
      chequeNumber: form.type === 'WITHDRAWAL' ? (form.chequeNumber || undefined) : undefined,
      chequeDate: form.type === 'WITHDRAWAL' ? (form.chequeDate || undefined) : undefined,
      notes: form.notes || undefined,
    });
  };

  const handleExportCsv = () => exportRowsAsCsv({
    filename: 'bank-transactions',
    columns: [
      { label: 'Date', accessor: (t) => formatDate(t.transactionDate) },
      { label: 'Bank account', accessor: (t) => t.cashAccount?.name },
      { label: 'Type', accessor: (t) => TYPE_LABELS[t.type] },
      { label: 'Amount (GHS)', accessor: (t) => (t.amountPesewas / 100).toFixed(2) },
      { label: 'Contra account', accessor: (t) => (t.contraAccount ? `${t.contraAccount.code} — ${t.contraAccount.name}` : '') },
      { label: 'Counterparty', accessor: (t) => t.counterparty || '' },
      { label: 'Reference', accessor: (t) => t.reference || '' },
      { label: 'Cheque #', accessor: (t) => t.chequeNumber || '' },
      { label: 'Cheque date', accessor: (t) => (t.chequeDate ? formatDate(t.chequeDate) : '') },
      { label: 'Status', accessor: (t) => t.status },
    ],
    rows: transactions,
  });

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><SwapIcon /></span>
        <div>
          <h2>Bank Deposits &amp; Withdrawals</h2>
          <p className="page-subhead">
            Record money moving between a bank account and an external party — a cash deposit, a grant, a bank charge, or
            any withdrawal not already captured by another module. To move money between the school&apos;s own accounts,
            use Cash Transfer instead. Every transaction here posts straight to the general ledger and updates the
            account&apos;s balance immediately.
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
      <form className="inline-form" onSubmit={handleSubmit}>
        <div className="form-field">
          <label htmlFor="bank-transaction-account">Bank account</label>
          <select
            id="bank-transaction-account"
            className="account-select"
            value={form.cashAccountId}
            onChange={(e) => setForm({ ...form, cashAccountId: e.target.value })}
            disabled={createMutation.isPending}
          >
            <option value="">Select…</option>
            {bankAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="bank-transaction-type">Type</label>
          <select
            id="bank-transaction-type"
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
            disabled={createMutation.isPending}
          >
            {Object.entries(TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="bank-transaction-amount">Amount (GH₵)</label>
          <input
            id="bank-transaction-amount"
            type="number"
            min="0"
            step="0.01"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            disabled={createMutation.isPending}
          />
        </div>
        <div className="form-field">
          <label htmlFor="bank-transaction-date">Date</label>
          <DatePicker
            id="bank-transaction-date"
            value={form.transactionDate}
            onChange={(e) => setForm({ ...form, transactionDate: e.target.value })}
            disabled={createMutation.isPending}
          />
        </div>
        <div className="form-field">
          <label htmlFor="bank-transaction-contra">{form.type === 'DEPOSIT' ? 'Source of funds' : 'Used for'}</label>
          <select
            id="bank-transaction-contra"
            className="account-select"
            value={form.contraAccountId}
            onChange={(e) => setForm({ ...form, contraAccountId: e.target.value })}
            disabled={createMutation.isPending}
          >
            <option value="">Select account…</option>
            {contraAccountOptions.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="bank-transaction-counterparty">Counterparty (optional)</label>
          <input
            id="bank-transaction-counterparty"
            placeholder="e.g. Ghana Education Trust Fund"
            value={form.counterparty}
            onChange={(e) => setForm({ ...form, counterparty: e.target.value })}
            disabled={createMutation.isPending}
          />
        </div>
        <div className="form-field">
          <label htmlFor="bank-transaction-reference">Reference (optional)</label>
          <input
            id="bank-transaction-reference"
            placeholder="e.g. transaction #"
            value={form.reference}
            onChange={(e) => setForm({ ...form, reference: e.target.value })}
            disabled={createMutation.isPending}
          />
        </div>
        {form.type === 'WITHDRAWAL' && (
          <>
            <div className="form-field">
              <label htmlFor="bank-transaction-cheque-number">Cheque number (optional)</label>
              <input
                id="bank-transaction-cheque-number"
                placeholder="e.g. 000123"
                value={form.chequeNumber}
                onChange={(e) => setForm({ ...form, chequeNumber: e.target.value })}
                disabled={createMutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="bank-transaction-cheque-date">Cheque date (optional)</label>
              <DatePicker
                id="bank-transaction-cheque-date"
                value={form.chequeDate}
                onChange={(e) => setForm({ ...form, chequeDate: e.target.value })}
                disabled={createMutation.isPending}
              />
            </div>
          </>
        )}
        <div className="form-field">
          <label htmlFor="bank-transaction-notes">Notes (optional)</label>
          <input
            id="bank-transaction-notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            disabled={createMutation.isPending}
          />
        </div>
        <button
          type="submit"
          disabled={createMutation.isPending || !form.cashAccountId || !form.contraAccountId || !form.amount}
        >
          Record {TYPE_LABELS[form.type].toLowerCase()}
        </button>
      </form>
          <div className="page-header-actions">
            <button type="button" onClick={handleExportCsv} disabled={transactions.length === 0}>Export CSV</button>
          </div>
        </PageCard.Header>

        <PageCard.Body flush>
      {isLoading ? (
        <p style={{ padding: '24px' }}>Loading…</p>
      ) : isError ? (
        <p className="form-error" style={{ padding: '24px' }}>{getErrorMessage(error, 'Failed to load bank transactions.')}</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>#</th><th>Date</th><th>Bank account</th><th>Type</th><th className="cell-amount">Amount</th>
                <th>Contra account</th><th>Counterparty</th><th>Cheque</th><th>Status</th><th></th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t, index) => (
                <tr key={t.id}>
                  <td className="cell-muted">{index + 1}</td>
                  <td>{formatDate(t.transactionDate)}</td>
                  <td>{t.cashAccount?.name}</td>
                  <td className="cell-muted">{TYPE_LABELS[t.type]}</td>
                  <td className="cell-amount">{formatGHS(t.amountPesewas)}</td>
                  <td className="cell-muted">{t.contraAccount ? `${t.contraAccount.code} — ${t.contraAccount.name}` : '—'}</td>
                  <td className="cell-muted">{t.counterparty || '—'}</td>
                  <td className="cell-muted">
                    {t.chequeNumber ? `${t.chequeNumber}${t.chequeDate ? ` · ${formatDate(t.chequeDate)}` : ''}` : '—'}
                  </td>
                  <td className="cell-muted">{t.status === 'VOIDED' ? 'Voided' : 'Active'}</td>
                  <td>
                    {t.status === 'ACTIVE' && (
                      <div className="row-actions">
                        <button
                          type="button"
                          className="row-icon-btn row-icon-btn-void"
                          onClick={() => setVoidingTransaction(t)}
                          aria-label={`Void transaction on ${formatDate(t.transactionDate)}`}
                          title="Void"
                        >
                          <CloseIcon />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {transactions.length === 0 && (
                <tr><td colSpan={10} className="cell-muted">No bank deposits or withdrawals recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
        </PageCard.Body>
      </PageCard>

      <VoidBankTransactionModal
        transaction={voidingTransaction}
        onClose={() => setVoidingTransaction(null)}
        onVoided={invalidate}
      />
    </div>
  );
}
