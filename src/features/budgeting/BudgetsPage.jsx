import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchBudgets, fetchBudget, createBudget, approveBudget, fetchBudgetVsActual,
} from './api';
import { fetchAccounts } from '../accounting/api';
import { generateAccountingReportPdf, formatAmount } from '../accounting/reportPdf';
import { printReport, useClearPrintClassAfterPrint } from '../accounting/usePrintDocument';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { fetchAcademicYears, fetchTerms } from '../academic/api';
import { exportRowsAsCsv } from '../../lib/exportCsv';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDateTime } from '../../lib/formatDate';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { EyeIcon, BudgetIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];
const emptyLine = { accountId: '', termId: '', budgetedAmount: '' };
const emptyForm = { academicYearId: '', name: '', lines: [{ ...emptyLine }] };

// Set spending/income targets per account, then compare against what the
// general ledger actually recorded — "actual" is never stored, it's always
// a live sum over JournalLine for the period the line covers.
export function BudgetsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [selectedBudgetId, setSelectedBudgetId] = useState(null);

  useClearPrintClassAfterPrint();

  const { data: budgets = EMPTY_ARRAY, isLoading, isError, error } = useQuery({ queryKey: ['budgets'], queryFn: fetchBudgets });
  const { data: accounts = EMPTY_ARRAY } = useQuery({ queryKey: ['accounts'], queryFn: () => fetchAccounts() });
  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', form.academicYearId],
    queryFn: () => fetchTerms(form.academicYearId),
    enabled: !!form.academicYearId,
  });

  const { data: selectedBudget } = useQuery({
    queryKey: ['budget', selectedBudgetId],
    queryFn: () => fetchBudget(selectedBudgetId),
    enabled: !!selectedBudgetId,
  });
  const { data: vsActual } = useQuery({
    queryKey: ['budget-vs-actual', selectedBudgetId],
    queryFn: () => fetchBudgetVsActual(selectedBudgetId),
    enabled: !!selectedBudgetId,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['budgets'] });

  const createMutation = useMutation({
    mutationFn: createBudget,
    onSuccess: (budget) => {
      invalidate();
      setShowForm(false);
      setForm(emptyForm);
      setSelectedBudgetId(budget.id);
      toast.success('Budget created.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to create budget.')),
  });

  const approveMutation = useMutation({
    mutationFn: approveBudget,
    onSuccess: () => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ['budget', selectedBudgetId] });
      toast.success('Budget approved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to approve budget.')),
  });

  const addLine = () => setForm((prev) => ({ ...prev, lines: [...prev.lines, { ...emptyLine }] }));
  const updateLine = (index, patch) => setForm((prev) => ({
    ...prev, lines: prev.lines.map((l, i) => (i === index ? { ...l, ...patch } : l)),
  }));
  const removeLine = (index) => setForm((prev) => ({ ...prev, lines: prev.lines.filter((_, i) => i !== index) }));

  const handleCreate = (e) => {
    e.preventDefault();
    if (!form.academicYearId || !form.name.trim()) return;
    createMutation.mutate({
      academicYearId: form.academicYearId,
      name: form.name.trim(),
      lines: form.lines
        .filter((l) => l.accountId && Number(l.budgetedAmount) > 0)
        .map((l) => ({
          accountId: l.accountId,
          termId: l.termId || undefined,
          budgetedAmountPesewas: Math.round(Number(l.budgetedAmount) * 100),
        })),
    });
  };

  const handleExportCsv = () => {
    if (!vsActual) return;
    exportRowsAsCsv({
      filename: `budget-vs-actual-${selectedBudget.name}`,
      columns: [
        { label: 'Account', accessor: (r) => `${r.accountCode} — ${r.accountName}` },
        { label: 'Period', accessor: (r) => r.termName },
        { label: 'Budgeted (GHS)', accessor: (r) => (r.budgetedAmountPesewas / 100).toFixed(2) },
        { label: 'Actual (GHS)', accessor: (r) => (r.actualPesewas / 100).toFixed(2) },
        { label: 'Variance (GHS)', accessor: (r) => (r.variancePesewas / 100).toFixed(2) },
      ],
      rows: vsActual.rows,
    });
  };

  const handleDownload = async () => {
    if (!vsActual || !selectedBudget) return;
    const logoUrl = user?.schoolLogoUrl || null;
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateAccountingReportPdf({
        title: 'Budget vs Actual',
        schoolName: user?.schoolName,
        logoDataUrl,
        scopeLines: [selectedBudget.name],
        sections: [{
          head: [['Account', 'Period', 'Budgeted', 'Actual', 'Variance']],
          rows: vsActual.rows.map((r) => [
            `${r.accountCode} — ${r.accountName}`, r.termName,
            formatAmount(r.budgetedAmountPesewas), formatAmount(r.actualPesewas), formatAmount(r.variancePesewas),
          ]).concat([[
            'Total', '', formatAmount(vsActual.totalBudgetedPesewas), formatAmount(vsActual.totalActualPesewas),
            formatAmount(vsActual.totalBudgetedPesewas - vsActual.totalActualPesewas),
          ]]),
          columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
        }],
        filenameParts: ['budget-vs-actual', selectedBudget.name],
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    }
  };

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><BudgetIcon /></span>
        <div>
          <h2>Budgets</h2>
          <p className="page-subhead">
            Set a spending/income target per account for the year (or a specific term), then compare against what
            actually posted to the general ledger. The variance column shows exactly how far over or under target
            each account is running, and the CSV export mirrors what&apos;s on screen.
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

      {showForm && (
        <form className="modal-form" onSubmit={handleCreate}>
          <PageCard>
            <PageCard.Body>
              <div className="modal-form-grid">
                <div className="form-field">
                  <label htmlFor="budget-year">Academic year</label>
                  <select id="budget-year" value={form.academicYearId} onChange={(e) => setForm({ ...form, academicYearId: e.target.value })}>
                    <option value="">Select…</option>
                    {academicYears.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="budget-name">Name</label>
                  <input id="budget-name" placeholder="e.g. 2026/2027 Budget" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
              </div>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>#</th><th>Account</th><th>Term (optional)</th><th>Budgeted (GH₵)</th><th></th></tr>
                  </thead>
                  <tbody>
                    {form.lines.map((line, index) => (
                      // eslint-disable-next-line react/no-array-index-key
                      <tr key={index}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>
                          <select
                            className="account-select"
                            value={line.accountId}
                            onChange={(e) => updateLine(index, { accountId: e.target.value })}
                          >
                            <option value="">Select account…</option>
                            {accounts.filter((a) => a.type === 'INCOME' || a.type === 'EXPENSE').map((a) => (
                              <option key={a.id} value={a.id}>{a.code} — {a.name}</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <select value={line.termId} onChange={(e) => updateLine(index, { termId: e.target.value })}>
                            <option value="">Full year</option>
                            {terms.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                          </select>
                        </td>
                        <td>
                          <input type="number" min="0" step="0.01" value={line.budgetedAmount} onChange={(e) => updateLine(index, { budgetedAmount: e.target.value })} />
                        </td>
                        <td>
                          {form.lines.length > 1 && <button type="button" onClick={() => removeLine(index)}>Remove</button>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </PageCard.Body>

            <PageCard.Footer>
              <div className="modal-actions">
                <button type="button" onClick={addLine}>Add line</button>
                <button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Saving…' : 'Create budget'}
                </button>
              </div>
            </PageCard.Footer>
          </PageCard>
        </form>
      )}

      <PageCard>
        <PageCard.Header>
          <div className="page-header-actions">
            <button type="button" onClick={() => setShowForm((v) => !v)}>
              {showForm ? 'Cancel' : 'New budget'}
            </button>
          </div>
        </PageCard.Header>
        <PageCard.Body flush>
          {isLoading ? <p style={{ padding: '24px' }}>Loading…</p> : isError ? (
            <p className="form-error" style={{ padding: '24px' }}>{getErrorMessage(error, 'Failed to load budgets.')}</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>#</th><th>Name</th><th>Status</th><th></th></tr>
                </thead>
                <tbody>
                  {budgets.map((b, index) => (
                    <tr key={b.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{b.name}</td>
                      <td>
                        <span className={`badge ${b.status === 'APPROVED' ? 'badge-status-active' : 'badge-status-open'}`}>
                          {b.status === 'APPROVED' ? 'Approved' : 'Draft'}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-view"
                            onClick={() => setSelectedBudgetId(b.id)}
                            aria-label={`View ${b.name}`}
                            title="View"
                          >
                            <EyeIcon />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {budgets.length === 0 && <tr><td colSpan={4} className="cell-muted">No budgets yet.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      {selectedBudget && vsActual && (
        <div className="ledger-section">
          <div className="report-preview-toolbar">
            <h4>{selectedBudget.name} — {selectedBudget.status === 'APPROVED' ? 'Approved' : 'Draft'}</h4>
            <div className="row-actions">
              <button type="button" onClick={printReport}>Print</button>
              <button type="button" onClick={handleExportCsv}>Export CSV</button>
              <button type="button" onClick={handleDownload}>Download PDF</button>
            </div>
          </div>
          <div className="report-print-area">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>#</th><th>Account</th><th>Period</th><th className="cell-amount">Budgeted</th><th className="cell-amount">Actual</th><th className="cell-amount">Variance</th></tr>
                </thead>
                <tbody>
                  {vsActual.rows.map((row, index) => (
                    <tr key={row.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{row.accountCode} — {row.accountName}</td>
                      <td className="cell-muted">{row.termName}</td>
                      <td className="cell-amount">{formatGHS(row.budgetedAmountPesewas)}</td>
                      <td className="cell-amount">{formatGHS(row.actualPesewas)}</td>
                      <td className={`cell-amount ${row.variancePesewas >= 0 ? 'amount-positive' : 'amount-negative'}`}>
                        {formatGHS(row.variancePesewas)}
                      </td>
                    </tr>
                  ))}
                  <tr className="totals-row">
                    <td></td>
                    <td colSpan={2}>Total</td>
                    <td className="cell-amount">{formatGHS(vsActual.totalBudgetedPesewas)}</td>
                    <td className="cell-amount">{formatGHS(vsActual.totalActualPesewas)}</td>
                    <td className="cell-amount">{formatGHS(vsActual.totalBudgetedPesewas - vsActual.totalActualPesewas)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="report-document-footer">
              <span>Generated {formatDateTime(new Date())}</span>
            </div>
          </div>
          {selectedBudget.status === 'DRAFT' && (
            <div className="modal-actions">
              <button type="button" onClick={() => approveMutation.mutate(selectedBudget.id)} disabled={approveMutation.isPending}>
                {approveMutation.isPending ? 'Approving…' : 'Approve budget'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
