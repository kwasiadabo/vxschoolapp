import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  fetchCashAccounts, fetchBankReconciliations, fetchBankReconciliationWorksheet,
  startBankReconciliation, setBankReconciliationClearedLines, completeBankReconciliation, cancelBankReconciliation,
} from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { EyeIcon, ScaleIcon, ChevronIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];

function sourceLabel(sourceType) {
  return sourceType.replaceAll('_', ' ');
}

const emptyStartForm = {
  statementDate: new Date().toISOString().slice(0, 10),
  statementEndingBalance: '',
  notes: '',
};

// The bank-rec workflow: pick a bank account, enter what the bank statement
// says the balance is as of a date, then check off which of the account's
// ledger lines (from *any* module) have actually cleared. The reconciliation
// can only complete once the difference hits exactly zero — see
// accounting/service.js#completeBankReconciliation.
export function BankReconciliationPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [cashAccountId, setCashAccountId] = useState('');
  const [startForm, setStartForm] = useState(emptyStartForm);
  const [selectedLineIds, setSelectedLineIds] = useState(() => new Set());

  const { data: cashAccounts = EMPTY_ARRAY } = useQuery({
    queryKey: ['cash-accounts'],
    queryFn: () => fetchCashAccounts(),
  });
  const bankAccounts = useMemo(() => cashAccounts.filter((a) => a.kind === 'BANK' && a.isActive), [cashAccounts]);

  useEffect(() => {
    if (!cashAccountId && bankAccounts.length > 0) setCashAccountId(bankAccounts[0].id);
  }, [bankAccounts, cashAccountId]);

  const { data: reconciliations = EMPTY_ARRAY } = useQuery({
    queryKey: ['bank-reconciliations', cashAccountId],
    queryFn: () => fetchBankReconciliations({ cashAccountId }),
    enabled: !!cashAccountId,
  });
  const inProgress = reconciliations.find((r) => r.status === 'IN_PROGRESS');
  const history = reconciliations.filter((r) => r.status === 'COMPLETED');

  const { data: worksheet, isLoading: isWorksheetLoading } = useQuery({
    queryKey: ['bank-reconciliation-worksheet', inProgress?.id],
    queryFn: () => fetchBankReconciliationWorksheet(inProgress.id),
    enabled: !!inProgress,
  });

  useEffect(() => {
    if (worksheet) setSelectedLineIds(new Set(worksheet.rows.filter((r) => r.cleared).map((r) => r.id)));
  }, [worksheet]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['bank-reconciliations'] });
    queryClient.invalidateQueries({ queryKey: ['bank-reconciliation-worksheet'] });
    queryClient.invalidateQueries({ queryKey: ['cash-accounts'] });
  };

  const startMutation = useMutation({
    mutationFn: (payload) => startBankReconciliation(payload),
    onSuccess: () => {
      invalidate();
      setStartForm(emptyStartForm);
      toast.success('Reconciliation started.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to start reconciliation.')),
  });

  const saveMutation = useMutation({
    mutationFn: () => setBankReconciliationClearedLines(inProgress.id, [...selectedLineIds]),
    onSuccess: () => {
      invalidate();
      toast.success('Selection saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save selection.')),
  });

  const completeMutation = useMutation({
    mutationFn: async () => {
      await setBankReconciliationClearedLines(inProgress.id, [...selectedLineIds]);
      return completeBankReconciliation(inProgress.id);
    },
    onSuccess: (completed) => {
      invalidate();
      toast.success('Reconciliation completed.');
      navigate(`/admin/accounting/bank-reconciliation/${completed.id}/report`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to complete reconciliation.')),
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelBankReconciliation(inProgress.id),
    onSuccess: () => {
      invalidate();
      toast.success('Reconciliation cancelled.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to cancel reconciliation.')),
  });

  const handleStart = (e) => {
    e.preventDefault();
    const statementEndingBalancePesewas = Math.round(Number(startForm.statementEndingBalance) * 100);
    if (!cashAccountId || Number.isNaN(statementEndingBalancePesewas)) return;
    startMutation.mutate({
      cashAccountId,
      statementDate: startForm.statementDate,
      statementEndingBalancePesewas,
      notes: startForm.notes || undefined,
    });
  };

  const toggleLine = (id) => {
    setSelectedLineIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleCancel = () => {
    if (window.confirm('Discard this in-progress reconciliation? Nothing has been marked cleared yet, so this is safe.')) {
      cancelMutation.mutate();
    }
  };

  // Live client-side recompute as checkboxes toggle — same formula as
  // accounting/service.js#computeReconciliationNumbers, so what the user
  // sees before saving matches what the server will enforce on completion.
  const liveNumbers = useMemo(() => {
    if (!worksheet) return null;
    let unclearedNetPesewas = 0;
    worksheet.rows.forEach((row) => {
      if (!selectedLineIds.has(row.id)) unclearedNetPesewas += Number(row.debitPesewas) - Number(row.creditPesewas);
    });
    const adjustedBankBalancePesewas = worksheet.reconciliation.statementEndingBalancePesewas + unclearedNetPesewas;
    const differencePesewas = adjustedBankBalancePesewas - worksheet.bookBalancePesewas;
    return { adjustedBankBalancePesewas, differencePesewas };
  }, [worksheet, selectedLineIds]);

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><ScaleIcon /></span>
        <div className="page-header-text">
          <h2>Bank Reconciliation</h2>
          <p className="page-subhead">
            Match every ledger line for a bank account against its statement — deposits, withdrawals, and every payment
            or transfer that ever cleared it — until the difference is exactly zero. Start by entering the statement's
            ending balance and date, then tick off each line as it clears; past reconciliations stay listed below for
            reference.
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

      <div className="form-field">
        <label htmlFor="reconciliation-account">Bank account</label>
        <select
          id="reconciliation-account"
          className="account-select"
          value={cashAccountId}
          onChange={(e) => setCashAccountId(e.target.value)}
        >
          <option value="">Select…</option>
          {bankAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>

      {cashAccountId && !inProgress && (
        <div className="ledger-section">
          <h4>Start a new reconciliation</h4>
          <form className="inline-form" onSubmit={handleStart}>
            <div className="form-field">
              <label htmlFor="reconciliation-statement-date">Statement date</label>
              <DatePicker
                id="reconciliation-statement-date"
                value={startForm.statementDate}
                onChange={(e) => setStartForm({ ...startForm, statementDate: e.target.value })}
                disabled={startMutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="reconciliation-statement-balance">Statement ending balance (GH₵)</label>
              <input
                id="reconciliation-statement-balance"
                type="number"
                step="0.01"
                value={startForm.statementEndingBalance}
                onChange={(e) => setStartForm({ ...startForm, statementEndingBalance: e.target.value })}
                disabled={startMutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="reconciliation-notes">Notes (optional)</label>
              <input
                id="reconciliation-notes"
                value={startForm.notes}
                onChange={(e) => setStartForm({ ...startForm, notes: e.target.value })}
                disabled={startMutation.isPending}
              />
            </div>
            <button type="submit" disabled={startMutation.isPending || !startForm.statementEndingBalance}>
              Start reconciliation
            </button>
          </form>
        </div>
      )}

      {inProgress && (
        <div className="ledger-section">
          <div className="page-header-row">
            <h4>
              Reconciling as of {formatDate(inProgress.statementDate)}
              {' '}(statement balance {formatGHS(inProgress.statementEndingBalancePesewas)})
            </h4>
            <div className="row-actions">
              <button type="button" onClick={handleCancel} disabled={cancelMutation.isPending}>Cancel</button>
            </div>
          </div>

          {isWorksheetLoading || !worksheet ? <p>Loading…</p> : (
            <>
              <div className="dashboard-grid">
                <div className="dashboard-card">
                  <span className="dashboard-card-label">Balance per books</span>
                  <p className="dashboard-card-main">{formatGHS(worksheet.bookBalancePesewas)}</p>
                  <p className="dashboard-card-meta">as of {formatDate(inProgress.statementDate)}</p>
                </div>
                <div className="dashboard-card">
                  <span className="dashboard-card-label">Adjusted bank balance</span>
                  <p className="dashboard-card-main">{formatGHS(liveNumbers.adjustedBankBalancePesewas)}</p>
                  <p className="dashboard-card-meta">statement + uncleared items</p>
                </div>
                <div className="dashboard-card">
                  <span className="dashboard-card-label">Difference</span>
                  <p className="dashboard-card-main" style={{ color: liveNumbers.differencePesewas === 0 ? '#1baf7a' : '#e34948' }}>
                    {formatGHS(liveNumbers.differencePesewas)}
                  </p>
                  <p className="dashboard-card-meta">
                    {liveNumbers.differencePesewas === 0 ? 'Balanced — ready to complete' : 'Check off items until this reaches zero'}
                  </p>
                </div>
              </div>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Cleared</th><th>Date</th><th>Entry #</th><th>Source</th><th>Description</th>
                      <th className="cell-amount">Debit</th><th className="cell-amount">Credit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {worksheet.rows.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <input
                            type="checkbox"
                            checked={selectedLineIds.has(row.id)}
                            onChange={() => toggleLine(row.id)}
                          />
                        </td>
                        <td>{formatDate(row.entryDate)}</td>
                        <td>{row.entryNumber}</td>
                        <td className="cell-muted">{sourceLabel(row.sourceType)}</td>
                        <td className="cell-muted">{row.description}</td>
                        <td className="cell-amount">{row.debitPesewas ? formatGHS(row.debitPesewas) : ''}</td>
                        <td className="cell-amount">{row.creditPesewas ? formatGHS(row.creditPesewas) : ''}</td>
                      </tr>
                    ))}
                    {worksheet.rows.length === 0 && (
                      <tr><td colSpan={7} className="cell-muted">No outstanding items — everything up to this date is already reconciled.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="row-actions">
                <button type="button" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
                  Save selection
                </button>
                <button
                  type="button"
                  onClick={() => completeMutation.mutate()}
                  disabled={completeMutation.isPending || liveNumbers.differencePesewas !== 0}
                >
                  Complete reconciliation
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {history.length > 0 && (
        <div className="ledger-section">
          <h4>Past reconciliations</h4>
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>#</th><th>Statement date</th><th className="cell-amount">Statement balance</th><th>Completed</th><th></th></tr>
              </thead>
              <tbody>
                {history.map((r, index) => (
                  <tr key={r.id}>
                    <td className="cell-muted">{index + 1}</td>
                    <td>{formatDate(r.statementDate)}</td>
                    <td className="cell-amount">{formatGHS(r.statementEndingBalancePesewas)}</td>
                    <td className="cell-muted">
                      {r.completedAt ? formatDate(r.completedAt) : '—'}
                      {r.completedBy ? ` by ${r.completedBy.fullName || r.completedBy.email}` : ''}
                    </td>
                    <td>
                      <div className="row-actions">
                        <Link
                          to={`/admin/accounting/bank-reconciliation/${r.id}/report`}
                          className="row-icon-btn row-icon-btn-view"
                          aria-label={`View report for reconciliation as of ${formatDate(r.statementDate)}`}
                          title="View"
                        >
                          <EyeIcon />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
