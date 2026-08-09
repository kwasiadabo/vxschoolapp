import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchPaymentAccounts, createPaymentAccount, updatePaymentAccount } from './api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { BankIcon, ChevronIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

const KIND_LABELS = { BANK: 'Bank', MOBILE_MONEY: 'Mobile money' };

const emptyForm = {
  name: '', kind: 'BANK', bankName: '', accountNumber: '', accountName: '',
};

// The school's own receiving accounts — bank accounts and mobile money
// numbers parents pay fees to. Shown on a bill only once it's confirmed
// (see BillDocument.jsx / billPdf.js), so a provisional bill never
// advertises payment details for an amount that could still change.
export function PaymentAccountsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);

  const { data: accounts = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['payment-accounts'],
    queryFn: () => fetchPaymentAccounts(),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['payment-accounts'] });

  const createMutation = useMutation({
    mutationFn: (payload) => createPaymentAccount(payload),
    onSuccess: () => {
      invalidate();
      setForm(emptyForm);
      toast.success('Payment account added.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to add payment account.')),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }) => updatePaymentAccount(id, { isActive }),
    onSuccess: invalidate,
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update payment account.')),
  });

  const handleAdd = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.accountNumber.trim()) return;
    createMutation.mutate({
      name: form.name.trim(),
      kind: form.kind,
      bankName: form.bankName.trim() || undefined,
      accountNumber: form.accountNumber.trim(),
      accountName: form.accountName.trim() || undefined,
    });
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><BankIcon /></span>
        <div className="page-header-text">
          <h2>Payment Details</h2>
          <p className="page-subhead">
            The bank accounts and mobile money numbers parents should pay fees to. Every active account listed here
            is printed on a bill once it&apos;s confirmed, so parents always know exactly where to pay.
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
          <form className="inline-form" onSubmit={handleAdd}>
            <div className="form-field">
              <label htmlFor="payment-account-name">Name</label>
              <input
                id="payment-account-name"
                placeholder="e.g. GCB Main Account"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                disabled={createMutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="payment-account-kind">Kind</label>
              <select
                id="payment-account-kind"
                value={form.kind}
                onChange={(e) => setForm({ ...form, kind: e.target.value })}
                disabled={createMutation.isPending}
              >
                {Object.entries(KIND_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="payment-account-bank">Bank / network name (optional)</label>
              <input
                id="payment-account-bank"
                placeholder={form.kind === 'MOBILE_MONEY' ? 'e.g. MTN Mobile Money' : 'e.g. GCB Bank'}
                value={form.bankName}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                disabled={createMutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="payment-account-number">Account / wallet number</label>
              <input
                id="payment-account-number"
                value={form.accountNumber}
                onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                disabled={createMutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="payment-account-holder">Account name (optional)</label>
              <input
                id="payment-account-holder"
                placeholder="Name the account is held in"
                value={form.accountName}
                onChange={(e) => setForm({ ...form, accountName: e.target.value })}
                disabled={createMutation.isPending}
              />
            </div>
            <button
              type="submit"
              disabled={createMutation.isPending || !form.name.trim() || !form.accountNumber.trim()}
            >
              Add account
            </button>
          </form>
        </PageCard.Header>

        <PageCard.Body flush>
          {isLoading ? <p style={{ padding: '24px' }}>Loading…</p> : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th><th>Name</th><th>Kind</th><th>Bank / network</th><th>Account number</th>
                    <th>Account name</th><th>Status</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((account, index) => (
                    <tr key={account.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{account.name}</td>
                      <td className="cell-muted">{KIND_LABELS[account.kind]}</td>
                      <td className="cell-muted">{account.bankName || '—'}</td>
                      <td className="cell-muted">{account.accountNumber}</td>
                      <td className="cell-muted">{account.accountName || '—'}</td>
                      <td>
                        <span className={`badge ${account.isActive ? 'badge-status-active' : 'badge-status-withdrawn'}`}>
                          {account.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => toggleActiveMutation.mutate({ id: account.id, isActive: !account.isActive })}
                          disabled={toggleActiveMutation.isPending}
                        >
                          {account.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {accounts.length === 0 && (
                    <tr><td colSpan={8} className="cell-muted">No payment accounts yet — add one above.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
