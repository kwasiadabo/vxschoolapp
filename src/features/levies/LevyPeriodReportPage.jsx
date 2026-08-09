import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchLevy, fetchLevyPeriodReport } from './api';
import { fetchTerms } from '../academic/api';
import { LevyPeriodReportDocument } from './LevyPeriodReportDocument';
import { generateLevyPeriodReportPdf } from './levyReportPdf';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { DatePicker } from '../../components/DatePicker';
import { ChevronIcon, ClipboardCheckIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];
const STATUS_LABELS = { PAID: 'Paid', PARTIAL: 'Partial', UNPAID: 'Unpaid' };

function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

export function LevyPeriodReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().slice(0, 10));
  const [termId, setTermId] = useState('');
  const [exporting, setExporting] = useState(false);

  const { data: levy } = useQuery({ queryKey: ['levy', id], queryFn: () => fetchLevy(id) });
  const isTermly = levy?.frequency === 'TERMLY';

  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', levy?.academicYearId],
    queryFn: () => fetchTerms(levy.academicYearId),
    enabled: !!levy && isTermly,
  });

  // Default the term selector to the school's current term once terms load,
  // without overriding a choice the user already made.
  useEffect(() => {
    if (!isTermly || termId || terms.length === 0) return;
    setTermId((terms.find((t) => t.isCurrent) || terms[terms.length - 1]).id);
  }, [isTermly, terms, termId]);

  const { data: report, isLoading } = useQuery({
    queryKey: ['levy-period-report', id, isTermly ? termId : asOfDate],
    queryFn: () => fetchLevyPeriodReport(id, isTermly ? { termId } : { asOfDate }),
    enabled: !!levy && (!isTermly || !!termId),
  });

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateLevyPeriodReportPdf({
        levy,
        report,
        schoolName: user?.schoolName,
        logoDataUrl,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExporting(false);
    }
  };

  const rows = report?.rows || EMPTY_ARRAY;
  const defaulters = report?.defaulters || EMPTY_ARRAY;
  const payments = report?.payments || EMPTY_ARRAY;
  const summary = report?.summary;

  return (
    <div>
      <div className="page-header-row">
        <button type="button" className="link-button" onClick={() => navigate(`/admin/levies/${id}`)}>← Back to levy</button>
      </div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><ClipboardCheckIcon /></span>
        <div>
          <h2 className="report-page-title">Period report — {levy?.name || 'Levy'}</h2>
          <p className="page-subhead">
            Payments collected and defaulters for a single period of this recurring levy. Switch periods below to
            see who paid and who was still owing at the end of each one.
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
        <PageCard.Body>
          <div className="fee-amount-scope-row">
            {isTermly ? (
              <div className="form-field">
                <label htmlFor="period-report-term">Term</label>
                <select id="period-report-term" value={termId} onChange={(e) => setTermId(e.target.value)}>
                  {terms.length === 0 && <option value="">No terms yet</option>}
                  {terms.map((term) => (
                    <option key={term.id} value={term.id}>{term.name}{term.isCurrent ? ' (current)' : ''}</option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="form-field">
                <label htmlFor="period-report-date">As of</label>
                <DatePicker
                  id="period-report-date"
                  value={asOfDate}
                  onChange={(e) => setAsOfDate(e.target.value)}
                />
              </div>
            )}
          </div>
        </PageCard.Body>
      </PageCard>

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          <p className="cell-muted">
            {report && `${formatDate(report.periodStart)} – ${formatDate(report.periodEnd)}`}
            {report?.term ? ` · ${report.term.name}` : ''}
          </p>

          <div className="report-summary-grid">
            <div className="report-stat">
              <span className="report-stat-label">Expected</span>
              <span className="report-stat-value">{formatGHS(summary?.totalExpectedPesewas)}</span>
            </div>
            <div className="report-stat">
              <span className="report-stat-label">Collected</span>
              <span className="report-stat-value">{formatGHS(summary?.totalCollectedPesewas)}</span>
            </div>
            <div className="report-stat">
              <span className="report-stat-label">Outstanding</span>
              <span className="report-stat-value">{formatGHS(summary?.totalOutstandingPesewas)}</span>
            </div>
            <div className="report-stat">
              <span className="report-stat-label">Collection rate</span>
              <span className="report-stat-value">{summary?.collectionRatePercent ?? 0}%</span>
            </div>
          </div>

          <PageCard>
            <PageCard.Header>
              <div className="report-preview-toolbar">
                <p className="cell-muted">{defaulters.length} defaulter{defaulters.length === 1 ? '' : 's'}</p>
                <div className="row-actions">
                  <button type="button" onClick={() => navigate(`/admin/levies/${id}/take-fees`)}>Take fees</button>
                  <button type="button" onClick={printReport}>Print</button>
                  <button type="button" onClick={handleDownload} disabled={exporting}>
                    {exporting ? 'Preparing PDF…' : 'Download PDF'}
                  </button>
                </div>
              </div>

              <div className="page-header-row">
                <h3>Defaulters</h3>
              </div>
            </PageCard.Header>
            <PageCard.Body flush>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Student</th>
                      <th>Class</th>
                      <th className="cell-amount">Owed</th>
                      <th className="cell-amount">Paid</th>
                      <th className="cell-amount">Balance</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {defaulters.map((row, index) => (
                      <tr key={row.student.id}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>
                          {row.student.fullName}{' '}
                          <span className="cell-muted">({row.student.studentNumber})</span>
                        </td>
                        <td>{row.classInfo ? [row.classInfo.levelName, row.classInfo.className].filter(Boolean).join(' — ') : '—'}</td>
                        <td className="cell-amount">{formatGHS(row.owedPesewas)}</td>
                        <td className="cell-amount">{formatGHS(row.paidPesewas)}</td>
                        <td className="cell-amount">{formatGHS(Math.max(0, row.balancePesewas))}</td>
                        <td>
                          <span className={`badge ${row.status === 'PARTIAL' ? 'badge-status-open' : 'badge-status-withdrawn'}`}>
                            {STATUS_LABELS[row.status]}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {defaulters.length === 0 && (
                      <tr>
                        <td colSpan={7} className="cell-muted">No defaulters for this period.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </PageCard.Body>
          </PageCard>

          <PageCard>
            <PageCard.Header>
              <div className="page-header-row">
                <h3>Payments this period</h3>
              </div>
            </PageCard.Header>
            <PageCard.Body flush>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Date</th>
                      <th>Student</th>
                      <th className="cell-amount">Amount</th>
                      <th>Method</th>
                      <th>Receipt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((payment, index) => (
                      <tr key={payment.id}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>{formatDate(payment.paidDate)}</td>
                        <td>
                          {payment.Student?.fullName}{' '}
                          <span className="cell-muted">({payment.Student?.studentNumber})</span>
                        </td>
                        <td className="cell-amount">{formatGHS(payment.amountPesewas)}</td>
                        <td>{PAYMENT_METHOD_LABELS[payment.method] || payment.method}</td>
                        <td>{payment.receiptNumber}</td>
                      </tr>
                    ))}
                    {payments.length === 0 && (
                      <tr>
                        <td colSpan={6} className="cell-muted">No payments recorded for this period.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </PageCard.Body>
          </PageCard>

          <div className="report-print-area">
            <LevyPeriodReportDocument
              levy={levy}
              report={report}
              rows={rows}
              defaulters={defaulters}
              payments={payments}
              summary={summary}
              schoolName={user?.schoolName}
              logoSrc={logoUrl}
            />
          </div>
        </>
      )}
    </div>
  );
}
