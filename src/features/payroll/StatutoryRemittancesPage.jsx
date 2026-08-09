import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchPayrollRuns, fetchPayrollRun, fetchStatutoryRemittancesForRun, recordStatutoryRemittance,
} from './api';
import { CashAccountSelect } from '../accounting/CashAccountSelect';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { ChevronIcon, SendIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];
const emptyForm = {
  payrollRunId: '', type: 'PAYE', amount: '', remittanceDate: new Date().toISOString().slice(0, 10), cashAccountId: '', description: '',
};

// Clears the PAYE/SSNIT Payable liability as the school actually remits to
// GRA/SSNIT — a separate step from paying staff net salary (payPayrollRun).
// Only possible against an APPROVED/PAID run (a DRAFT run's totals aren't
// final and nothing's posted to the GL yet), and only once per type per
// run — the backend enforces both, this page just mirrors them so the form
// never lets you attempt something it already knows will be rejected.
export function StatutoryRemittancesPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);

  const { data: allRuns = EMPTY_ARRAY } = useQuery({ queryKey: ['payroll-runs'], queryFn: fetchPayrollRuns });
  const runs = allRuns.filter((r) => r.status === 'APPROVED' || r.status === 'PAID');

  const { data: selectedRun } = useQuery({
    queryKey: ['payroll-run', form.payrollRunId],
    queryFn: () => fetchPayrollRun(form.payrollRunId),
    enabled: !!form.payrollRunId,
  });

  const { data: remittances = EMPTY_ARRAY } = useQuery({
    queryKey: ['statutory-remittances', form.payrollRunId],
    queryFn: () => fetchStatutoryRemittancesForRun(form.payrollRunId),
    enabled: !!form.payrollRunId,
  });
  const recordedTypes = new Set(remittances.map((r) => r.type));
  const typeAlreadyRecorded = recordedTypes.has(form.type);

  const remittanceMutation = useMutation({
    mutationFn: recordStatutoryRemittance,
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['journal-entries'] });
      queryClient.invalidateQueries({ queryKey: ['statutory-remittances', variables.payrollRunId] });
      setForm({ ...emptyForm, payrollRunId: form.payrollRunId });
      toast.success(`${variables.type} remittance recorded.`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to record remittance.')),
  });

  const applyDefaultAmount = (run, type) => {
    if (!run) return '';
    const defaultPesewas = type === 'PAYE'
      ? run.totalPayePesewas
      : run.totalSsnitEmployeePesewas + run.totalSsnitEmployerPesewas;
    return defaultPesewas ? (defaultPesewas / 100).toFixed(2) : '';
  };

  const handleRunChange = (payrollRunId) => {
    const run = runs.find((r) => r.id === payrollRunId);
    setForm({ ...emptyForm, payrollRunId, amount: applyDefaultAmount(run, form.type) });
  };

  const handleTypeChange = (type) => {
    setForm({ ...form, type, amount: applyDefaultAmount(selectedRun, type) });
  };

  // Once the already-recorded types load for a freshly-picked run, steer the
  // type selector to whichever one (if any) is still outstanding, so the
  // form doesn't default to something that's a guaranteed rejection.
  useEffect(() => {
    if (!form.payrollRunId || remittances.length === 0) return;
    if (!recordedTypes.has(form.type) || recordedTypes.size >= 2) return;
    const nextType = form.type === 'PAYE' ? 'SSNIT' : 'PAYE';
    setForm((f) => ({ ...f, type: nextType, amount: applyDefaultAmount(selectedRun, nextType) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remittances]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.payrollRunId || !form.amount || !form.remittanceDate || !form.cashAccountId || typeAlreadyRecorded) return;
    const amountPesewas = Math.round(Number(form.amount) * 100);
    if (Number.isNaN(amountPesewas) || amountPesewas <= 0) return;
    remittanceMutation.mutate({
      payrollRunId: form.payrollRunId,
      type: form.type,
      amountPesewas,
      remittanceDate: form.remittanceDate,
      cashAccountId: form.cashAccountId,
      description: form.description || undefined,
    });
  };

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><SendIcon /></span>
        <div className="page-header-text">
          <h2>Statutory Remittances</h2>
          <p className="page-subhead">
            Record a PAYE or SSNIT payment made to GRA/SSNIT for an approved payroll run — this clears the corresponding
            Payable liability in the general ledger. Only one remittance per type is allowed per run, so record the
            full amount for that run in one go.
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

      <form className="inline-form" onSubmit={handleSubmit}>
        <div className="form-field">
          <label htmlFor="remittance-run">Payroll run</label>
          <select id="remittance-run" value={form.payrollRunId} onChange={(e) => handleRunChange(e.target.value)} required>
            <option value="">Select a payroll run…</option>
            {runs.map((run) => (
              <option key={run.id} value={run.id}>
                {run.payPeriodLabel} ({formatDate(run.payPeriodStart)} – {formatDate(run.payPeriodEnd)})
              </option>
            ))}
          </select>
          {runs.length === 0 && (
            <p className="form-field-hint">No approved payroll runs yet — approve a run first under Payroll Runs.</p>
          )}
        </div>
        <div className="form-field">
          <label htmlFor="remittance-type">Type</label>
          <select
            id="remittance-type"
            value={form.type}
            onChange={(e) => handleTypeChange(e.target.value)}
            disabled={remittanceMutation.isPending || !form.payrollRunId}
          >
            <option value="PAYE">PAYE</option>
            <option value="SSNIT">SSNIT</option>
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="remittance-amount">Amount (GH₵)</label>
          <input
            id="remittance-amount"
            type="number"
            min="0"
            step="0.01"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            disabled={remittanceMutation.isPending || !form.payrollRunId}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="remittance-date">Date paid</label>
          <DatePicker
            id="remittance-date"
            value={form.remittanceDate}
            onChange={(e) => setForm({ ...form, remittanceDate: e.target.value })}
            disabled={remittanceMutation.isPending || !form.payrollRunId}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="remittance-cash-account">Cash/bank account</label>
          <CashAccountSelect
            id="remittance-cash-account"
            value={form.cashAccountId}
            onChange={(cashAccountId) => setForm({ ...form, cashAccountId })}
            disabled={remittanceMutation.isPending || !form.payrollRunId}
          />
        </div>
        <div className="form-field">
          <label htmlFor="remittance-description">Reference (optional)</label>
          <input
            id="remittance-description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            disabled={remittanceMutation.isPending || !form.payrollRunId}
          />
        </div>
        <button
          type="submit"
          disabled={remittanceMutation.isPending || !form.payrollRunId || !form.amount || !form.cashAccountId || typeAlreadyRecorded}
        >
          {remittanceMutation.isPending ? 'Recording…' : 'Record remittance'}
        </button>
      </form>

      {form.payrollRunId && typeAlreadyRecorded && (
        <p className="form-error">
          A {form.type} remittance has already been recorded for this payroll run — see below.
        </p>
      )}

      {selectedRun && (
        <div className="ledger-section ledger-section-flush">
          <h4>{selectedRun.payPeriodLabel} totals</h4>
          <div className="report-summary-grid">
            <div className="report-stat">
              <span className="report-stat-label">Total PAYE</span>
              <span className="report-stat-value">{formatGHS(selectedRun.totalPayePesewas)}</span>
            </div>
            <div className="report-stat">
              <span className="report-stat-label">Total SSNIT (employee)</span>
              <span className="report-stat-value">{formatGHS(selectedRun.totalSsnitEmployeePesewas)}</span>
            </div>
            <div className="report-stat">
              <span className="report-stat-label">Total SSNIT (employer)</span>
              <span className="report-stat-value">{formatGHS(selectedRun.totalSsnitEmployerPesewas)}</span>
            </div>
            <div className="report-stat">
              <span className="report-stat-label">Total SSNIT payable</span>
              <span className="report-stat-value">
                {formatGHS(selectedRun.totalSsnitEmployeePesewas + selectedRun.totalSsnitEmployerPesewas)}
              </span>
            </div>
          </div>
        </div>
      )}

      {form.payrollRunId && remittances.length > 0 && (
        <div className="ledger-section">
          <h4>Recorded for this run</h4>
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Type</th><th className="cell-amount">Amount</th><th>Date paid</th><th>Recorded</th></tr>
              </thead>
              <tbody>
                {remittances.map((r) => (
                  <tr key={r.id}>
                    <td>{r.type}</td>
                    <td className="cell-amount">{formatGHS(r.amountPesewas)}</td>
                    <td>{formatDate(r.remittanceDate)}</td>
                    <td className="cell-muted">{formatDateTime(r.createdAt)}</td>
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
