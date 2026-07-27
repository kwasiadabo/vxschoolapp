import { formatGHS } from '../../lib/formatCurrency';
import { formatDate, formatDateTime } from '../../lib/formatDate';

export function PettyCashReportDocument({
  vouchers, totalPesewas, schoolName, logoSrc, from, to, scopeLabel,
}) {
  return (
    <div className="report-document">
      <div className="report-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="report-document-logo" />}
        <div>
          <p className="report-document-school">{schoolName || 'School'}</p>
          <h3 className="report-document-title">Petty Cash Report</h3>
          <p className="report-document-scope">
            {formatDate(from)} – {formatDate(to)}{scopeLabel ? `  ·  ${scopeLabel}` : ''}
          </p>
        </div>
      </div>

      <div className="report-summary-grid">
        <div className="report-stat">
          <span className="report-stat-label">Vouchers</span>
          <span className="report-stat-value">{vouchers.length}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Total disbursed</span>
          <span className="report-stat-value">{formatGHS(totalPesewas)}</span>
        </div>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th className="cell-index">#</th>
              <th>Voucher #</th>
              <th>Date</th>
              <th>Paid to</th>
              <th>Purpose</th>
              <th>Category</th>
              <th className="cell-amount">Amount</th>
            </tr>
          </thead>
          <tbody>
            {vouchers.map((voucher, index) => (
              <tr key={voucher.id}>
                <td className="cell-index">{index + 1}</td>
                <td className="cell-muted">{voucher.voucherNumber}</td>
                <td>{formatDate(voucher.voucherDate)}</td>
                <td>{voucher.paidTo}</td>
                <td>{voucher.purpose}</td>
                <td className="cell-muted">{voucher.expenseItem?.name || 'Other'}</td>
                <td className="cell-amount">{formatGHS(voucher.amountPesewas)}</td>
              </tr>
            ))}
            {vouchers.length === 0 && (
              <tr>
                <td colSpan={7} className="cell-muted">No petty cash disbursements recorded for this period.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="report-document-footer">
        <span>Generated {formatDateTime(new Date())}</span>
        <span>{vouchers.length} voucher{vouchers.length === 1 ? '' : 's'}</span>
      </div>
    </div>
  );
}
