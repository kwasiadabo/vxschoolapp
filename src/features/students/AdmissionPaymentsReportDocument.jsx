import { formatGHS } from '../../lib/formatCurrency';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';

export function AdmissionPaymentsReportDocument({
  payments, totalPesewas, schoolName, logoSrc, from, to, scopeLabel,
}) {
  return (
    <div className="report-document">
      <div className="report-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="report-document-logo" />}
        <div>
          <p className="report-document-school">{schoolName || 'School'}</p>
          <h3 className="report-document-title">Admission Fee Payments Report</h3>
          <p className="report-document-scope">
            {formatDate(from)} – {formatDate(to)}{scopeLabel ? `  ·  ${scopeLabel}` : ''}
          </p>
        </div>
      </div>

      <div className="report-summary-grid">
        <div className="report-stat">
          <span className="report-stat-label">Payments</span>
          <span className="report-stat-value">{payments.length}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Total collected</span>
          <span className="report-stat-value">{formatGHS(totalPesewas)}</span>
        </div>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th className="cell-index">#</th>
              <th>Date</th>
              <th>Student</th>
              <th>Class</th>
              <th>Fee items</th>
              <th>Method</th>
              <th>Cash account</th>
              <th className="cell-amount">Amount</th>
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
                <td>{payment.classInfo ? [payment.classInfo.levelName, payment.classInfo.className].filter(Boolean).join(' — ') : '—'}</td>
                <td>{(payment.items || []).map((item) => item.FeeType?.name).filter(Boolean).join(', ') || '—'}</td>
                <td>{PAYMENT_METHOD_LABELS[payment.method] || payment.method}</td>
                <td>{payment.cashAccount?.name || '—'}</td>
                <td className="cell-amount">{formatGHS(payment.amountPesewas)}</td>
              </tr>
            ))}
            {payments.length === 0 && (
              <tr>
                <td colSpan={8} className="cell-muted">No admission fee payments recorded for this period.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="report-document-footer">
        <span>Generated {formatDateTime(new Date())}</span>
        <span>{payments.length} payment{payments.length === 1 ? '' : 's'}</span>
      </div>
    </div>
  );
}
