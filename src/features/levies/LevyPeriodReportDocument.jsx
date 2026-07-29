import { formatGHS } from '../../lib/formatCurrency';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';

const STATUS_LABELS = { PAID: 'Paid', PARTIAL: 'Partial', UNPAID: 'Unpaid' };

export function LevyPeriodReportDocument({
  levy, report, defaulters, payments, summary, schoolName, logoSrc,
}) {
  const periodLabel = report
    ? [`${formatDate(report.periodStart)} – ${formatDate(report.periodEnd)}`, report.term?.name].filter(Boolean).join(' · ')
    : '';

  return (
    <div className="report-document">
      <div className="report-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="report-document-logo" />}
        <div>
          <p className="report-document-school">{schoolName || 'School'}</p>
          <h3 className="report-document-title">{levy?.name || 'Levy'} — Period Report</h3>
          <p className="report-document-scope">{periodLabel}</p>
        </div>
      </div>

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

      <h4>Defaulters</h4>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th className="cell-index">#</th>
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
                <td className="cell-index">{index + 1}</td>
                <td>
                  {row.student.fullName}{' '}
                  <span className="cell-muted">({row.student.studentNumber})</span>
                </td>
                <td>{row.classInfo ? [row.classInfo.levelName, row.classInfo.className].filter(Boolean).join(' — ') : '—'}</td>
                <td className="cell-amount">{formatGHS(row.owedPesewas)}</td>
                <td className="cell-amount">{formatGHS(row.paidPesewas)}</td>
                <td className="cell-amount">{formatGHS(Math.max(0, row.balancePesewas))}</td>
                <td>{STATUS_LABELS[row.status] || row.status}</td>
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

      <h4>Payments this period</h4>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th className="cell-index">#</th>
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
                <td className="cell-index">{index + 1}</td>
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

      <div className="report-document-footer">
        <span>Generated {formatDateTime(new Date())}</span>
        <span>{defaulters.length} defaulter{defaulters.length === 1 ? '' : 's'}</span>
      </div>
    </div>
  );
}
