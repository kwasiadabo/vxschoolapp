import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAccounts, createAccount, updateAccount } from './api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { exportRowsAsCsv } from '../../lib/exportCsv';
import { PageCard } from '../../components/PageCard';
import { AccountingIcon, ChevronIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

const ACCOUNT_TYPES = ['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE'];
const TYPE_LABELS = {
  ASSET: 'Assets', LIABILITY: 'Liabilities', EQUITY: 'Equity', INCOME: 'Income', EXPENSE: 'Expenses',
};

const emptyForm = {
  code: '', name: '', type: 'EXPENSE', normalBalance: 'DEBIT',
};

// Setup page for the accounting subsystem's ledger accounts — most schools
// never need to touch this beyond the seeded defaults, but a custom account
// (e.g. a specific grant fund, a second loan) can be added here and picked
// up anywhere else an accountCode/account picker appears (manual journal
// entries, fixed assets, budgeting).
export function ChartOfAccountsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);

  const { data: accounts = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => fetchAccounts(),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['accounts'] });

  const createMutation = useMutation({
    mutationFn: createAccount,
    onSuccess: () => {
      invalidate();
      setForm(emptyForm);
      toast.success('Account added.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to add account.')),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }) => updateAccount(id, { isActive }),
    onSuccess: () => {
      invalidate();
      toast.success('Account updated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update account.')),
  });

  const byType = useMemo(() => {
    const groups = {};
    ACCOUNT_TYPES.forEach((t) => { groups[t] = []; });
    accounts.forEach((a) => { (groups[a.type] ||= []).push(a); });
    return groups;
  }, [accounts]);

  const handleAdd = (e) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim()) return;
    createMutation.mutate(form);
  };

  const handleExportCsv = () => exportRowsAsCsv({
    filename: 'chart-of-accounts',
    columns: [
      { label: 'Code', accessor: (a) => a.code },
      { label: 'Name', accessor: (a) => a.name },
      { label: 'Type', accessor: (a) => TYPE_LABELS[a.type] },
      { label: 'Normal balance', accessor: (a) => a.normalBalance },
      { label: 'Status', accessor: (a) => (a.isActive ? 'Active' : 'Inactive') },
    ],
    rows: accounts,
  });

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><AccountingIcon /></span>
        <div>
          <h2>Chart of Accounts</h2>
          <p className="page-subhead">
            Every ledger account behind the school&apos;s books — the seeded defaults cover fees, levies, expenses,
            payroll, and fixed assets. Add a custom account only if none of these already fit. Each account&apos;s
            normal balance (debit or credit) is fixed once created and decides how it behaves in every journal entry
            and financial statement.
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
          <div className="page-header-actions">
            <button type="button" onClick={handleExportCsv} disabled={accounts.length === 0}>Export CSV</button>
          </div>
        </PageCard.Header>
        <PageCard.Body>
      <form className="inline-form" onSubmit={handleAdd}>
        <div className="form-field">
          <label htmlFor="account-code">Code</label>
          <input
            id="account-code"
            placeholder="e.g. 4095"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            disabled={createMutation.isPending}
          />
        </div>
        <div className="form-field">
          <label htmlFor="account-name">Name</label>
          <input
            id="account-name"
            placeholder="e.g. Grant Income"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            disabled={createMutation.isPending}
          />
        </div>
        <div className="form-field">
          <label htmlFor="account-type">Type</label>
          <select
            id="account-type"
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
            disabled={createMutation.isPending}
          >
            {ACCOUNT_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="account-normal-balance">Normal balance</label>
          <select
            id="account-normal-balance"
            value={form.normalBalance}
            onChange={(e) => setForm({ ...form, normalBalance: e.target.value })}
            disabled={createMutation.isPending}
          >
            <option value="DEBIT">Debit</option>
            <option value="CREDIT">Credit</option>
          </select>
        </div>
        <button type="submit" disabled={createMutation.isPending || !form.code.trim() || !form.name.trim()}>
          Add account
        </button>
      </form>
        </PageCard.Body>
      </PageCard>

      {isLoading ? <p>Loading…</p> : (
        ACCOUNT_TYPES.map((type) => (
          <PageCard key={type}>
            <PageCard.Header>
              <h4>{TYPE_LABELS[type]}</h4>
            </PageCard.Header>
            <PageCard.Body flush>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>#</th><th>Code</th><th>Name</th><th>Normal balance</th><th>Status</th><th></th></tr>
                </thead>
                <tbody>
                  {byType[type].map((account, index) => (
                    <tr key={account.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{account.code}</td>
                      <td>{account.name}</td>
                      <td className="cell-muted">{account.normalBalance === 'DEBIT' ? 'Debit' : 'Credit'}</td>
                      <td>
                        <span className={`badge ${account.isActive ? 'badge-status-active' : 'badge-status-withdrawn'}`}>
                          {account.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        {!account.isSystemAccount && (
                          <button
                            type="button"
                            onClick={() => toggleActiveMutation.mutate({ id: account.id, isActive: !account.isActive })}
                          >
                            {account.isActive ? 'Deactivate' : 'Reactivate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {byType[type].length === 0 && (
                    <tr><td colSpan={6} className="cell-muted">No accounts of this type yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            </PageCard.Body>
          </PageCard>
        ))
      )}
    </div>
  );
}
