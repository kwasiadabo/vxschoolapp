import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchTransportBillingReport, previewTransportInvoices, generateTransportInvoices,
  deleteTransportInvoice, fetchVehicles,
} from './api';
import { fetchAcademicYears, fetchTerms } from '../academic/api';
import { Modal } from '../../components/Modal';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { useAuth } from '../../store/AuthContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, ReceiptIcon } from '../../app/AppLayout';

const CANDIDATE_STATUS_LABELS = {
  PENDING: 'Will be invoiced',
  ALREADY_INVOICED: 'Already invoiced',
  NO_RATE: 'No rate set — skipped',
};

const EMPTY_ARRAY = [];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function TransportBillingPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const { user, hasRole } = useAuth();
  const queryClient = useQueryClient();
  const canReverse = hasRole('SCHOOL_ADMIN', 'ACCOUNTANT');

  const [billingCycle, setBillingCycle] = useState('');
  const [academicYearId, setAcademicYearId] = useState('');
  const [termId, setTermId] = useState('');
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [vehicleFilter, setVehicleFilter] = useState('all');
  const [showPreview, setShowPreview] = useState(false);

  const { data: vehicles = EMPTY_ARRAY } = useQuery({ queryKey: ['vehicles'], queryFn: fetchVehicles });
  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', academicYearId],
    queryFn: () => fetchTerms(academicYearId),
    enabled: !!academicYearId,
  });

  const reportParams = {
    billingCycle: billingCycle || undefined,
    termId: billingCycle === 'TERMLY' ? (termId || undefined) : undefined,
    month: billingCycle === 'MONTHLY' ? month : undefined,
    year: billingCycle === 'MONTHLY' ? year : undefined,
    vehicleId: vehicleFilter !== 'all' ? vehicleFilter : undefined,
  };

  const { data: report, isLoading } = useQuery({
    queryKey: ['transport-billing-report', reportParams],
    queryFn: () => fetchTransportBillingReport(reportParams),
  });

  const invalidateReport = () => queryClient.invalidateQueries({ queryKey: ['transport-billing-report'] });

  const generatePayload = {
    billingCycle, termId: termId || undefined, month: month || undefined, year: year || undefined,
  };
  const canGenerate = billingCycle === 'TERMLY' ? !!termId : !!(month && year);

  const { data: preview, isLoading: previewLoading } = useQuery({
    queryKey: ['transport-invoice-preview', generatePayload],
    queryFn: () => previewTransportInvoices(generatePayload),
    enabled: showPreview && canGenerate,
  });

  const generateMutation = useMutation({
    mutationFn: generateTransportInvoices,
    onSuccess: (result) => {
      invalidateReport();
      setShowPreview(false);
      toast.success(
        `${result.periodLabel}: ${result.invoicesCreated} invoice${result.invoicesCreated === 1 ? '' : 's'} created`
        + `${result.invoicesSkipped > 0 ? `, ${result.invoicesSkipped} already existed` : ''}`
        + `${result.studentsWithNoRate > 0 ? `, ${result.studentsWithNoRate} skipped (vehicle has no rate set)` : ''}.`,
      );
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to generate invoices.')),
  });

  const handlePreview = () => {
    if (!canGenerate) return;
    setShowPreview(true);
  };

  const handleConfirmGenerate = () => generateMutation.mutate(generatePayload);

  const reverseMutation = useMutation({
    mutationFn: deleteTransportInvoice,
    onSuccess: () => {
      invalidateReport();
      toast.success('Invoice reversed.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to reverse invoice.')),
  });

  const handleReverse = async (row) => {
    const ok = await confirm({
      title: 'Reverse this invoice?',
      message: `This reverses the journal entry for ${row.student?.fullName}'s ${row.periodLabel} transport invoice `
        + `(${formatGHS(row.amountPesewas)}) and removes it. Only possible if no payment has been recorded against it.`,
      confirmLabel: 'Reverse invoice',
      tone: 'danger',
    });
    if (!ok) return;
    reverseMutation.mutate(row.invoiceId);
  };

  const rows = report?.rows || EMPTY_ARRAY;
  const subscriberSummary = report?.subscriberSummary;
  const summary = report?.summary;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><ReceiptIcon /></span>
        <div className="page-header-text">
          <h2>Transport Billing</h2>
          <p className="page-subhead">
            Generate termly or monthly transport invoices for subscribed students and see what was billed for a period.
            New subscriptions are billed automatically as soon as they're created. To see who owes money or record a
            payment, go to <strong>Transport → Debtors</strong> or <strong>Transport → Payments</strong>. Preview a
            run before generating it to see exactly who&apos;ll be invoiced and how much.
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

      <div className="report-summary-grid">
        <div className="report-stat">
          <span className="report-stat-label">Students on transport</span>
          <span className="report-stat-value">{subscriberSummary?.total ?? '—'}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Termly / Monthly subscribers</span>
          <span className="report-stat-value">{subscriberSummary ? `${subscriberSummary.termly} / ${subscriberSummary.monthly}` : '—'}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Awaiting first payment</span>
          <span className="report-stat-value">{subscriberSummary?.awaitingPayment ?? 0}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Invoices in view</span>
          <span className="report-stat-value">{summary?.invoicedCount ?? 0}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Total invoiced</span>
          <span className="report-stat-value">{formatGHS(summary?.totalInvoicedPesewas ?? 0)}</span>
        </div>
      </div>

      <PageCard>
        <PageCard.Header>
          <div className="fee-amount-scope-row">
            <div className="form-field">
              <label htmlFor="billing-cycle-select">Billing cycle</label>
              <select
                id="billing-cycle-select"
                value={billingCycle}
                onChange={(e) => { setBillingCycle(e.target.value); setTermId(''); }}
              >
                <option value="">All students</option>
                <option value="TERMLY">Termly</option>
                <option value="MONTHLY">Monthly</option>
              </select>
            </div>

            {billingCycle === 'TERMLY' && (
              <>
                <div className="form-field">
                  <label htmlFor="billing-year-select">Academic year</label>
                  <select id="billing-year-select" value={academicYearId} onChange={(e) => { setAcademicYearId(e.target.value); setTermId(''); }}>
                    <option value="">Select year</option>
                    {academicYears.map((y) => (
                      <option key={y.id} value={y.id}>{y.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="billing-term-select">Term</label>
                  <select id="billing-term-select" value={termId} onChange={(e) => setTermId(e.target.value)} disabled={!academicYearId}>
                    <option value="">Select term</option>
                    {terms.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {billingCycle === 'MONTHLY' && (
              <>
                <div className="form-field">
                  <label htmlFor="billing-month-select">Month</label>
                  <select id="billing-month-select" value={month} onChange={(e) => setMonth(e.target.value)}>
                    {MONTHS.map((name, i) => (
                      <option key={name} value={i + 1}>{name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="billing-year-input">Year</label>
                  <input id="billing-year-input" type="number" value={year} onChange={(e) => setYear(e.target.value)} />
                </div>
              </>
            )}

            <div className="form-field">
              <label htmlFor="billing-vehicle-filter">Vehicle</label>
              <select id="billing-vehicle-filter" value={vehicleFilter} onChange={(e) => setVehicleFilter(e.target.value)}>
                <option value="all">All vehicles</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>

            {billingCycle && (
              <div className="form-field">
                <label>&nbsp;</label>
                <button type="button" onClick={handlePreview} disabled={!canGenerate}>
                  Preview students to bill
                </button>
              </div>
            )}
          </div>
        </PageCard.Header>

        <PageCard.Body flush>
          {isLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th><th>Student</th><th>Vehicle</th><th>Cycle</th><th>Period</th><th>Due date</th>
                    <th className="cell-amount">Amount</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={row.invoiceId}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{row.student?.fullName}</td>
                      <td className="cell-muted">{row.vehicleName || '—'}</td>
                      <td className="cell-muted">{row.billingCycle === 'MONTHLY' ? 'Monthly' : 'Termly'}</td>
                      <td className="cell-muted">{row.periodLabel}</td>
                      <td className="cell-muted">{formatDate(row.dueDate)}</td>
                      <td className="cell-amount">{formatGHS(row.amountPesewas)}</td>
                      <td>
                        {canReverse && (
                          <button
                            type="button"
                            onClick={() => handleReverse(row)}
                            disabled={reverseMutation.isPending || row.createdByUserId === user?.id}
                            title={row.createdByUserId === user?.id ? 'You generated this invoice — ask another authorized user to reverse it' : undefined}
                          >
                            Reverse
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={8} className="cell-muted">No transport invoices match this filter.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <Modal open={showPreview} onClose={() => setShowPreview(false)} title="Students affected by this bill generation" wide>
        {previewLoading || !preview ? (
          <p>Loading…</p>
        ) : (
          <>
            <p className="dashboard-subhead">
              {preview.periodLabel} — due {formatDate(preview.dueDate)}
            </p>
            <div className="report-summary-grid">
              <div className="report-stat">
                <span className="report-stat-label">Will be invoiced</span>
                <span className="report-stat-value">{preview.toInvoiceCount}</span>
              </div>
              <div className="report-stat">
                <span className="report-stat-label">Already invoiced</span>
                <span className="report-stat-value">{preview.alreadyInvoicedCount}</span>
              </div>
              <div className="report-stat">
                <span className="report-stat-label">No rate set</span>
                <span className="report-stat-value">{preview.noRateCount}</span>
              </div>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Student</th><th>Vehicle</th><th>Status</th><th className="cell-amount">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.students.map((s) => (
                    <tr key={s.studentTransportId}>
                      <td>{s.studentName}</td>
                      <td className="cell-muted">{s.vehicleName || '—'}</td>
                      <td className={s.status === 'PENDING' ? '' : 'cell-muted'}>{CANDIDATE_STATUS_LABELS[s.status]}</td>
                      <td className="cell-amount">{s.amountPesewas != null ? formatGHS(s.amountPesewas) : '—'}</td>
                    </tr>
                  ))}
                  {preview.students.length === 0 && (
                    <tr>
                      <td colSpan={4} className="cell-muted">No subscribed students match this billing cycle.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="modal-actions">
              <button type="button" onClick={() => setShowPreview(false)} disabled={generateMutation.isPending}>
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmGenerate}
                disabled={generateMutation.isPending || preview.toInvoiceCount === 0}
              >
                {generateMutation.isPending
                  ? 'Generating…'
                  : `Generate ${preview.toInvoiceCount} invoice${preview.toInvoiceCount === 1 ? '' : 's'}`}
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
