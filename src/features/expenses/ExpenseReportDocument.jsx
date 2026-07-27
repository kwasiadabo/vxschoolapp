import { formatGHS } from '../../lib/formatCurrency';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';

export function ExpenseReportDocument({
  expenses, totalPesewas, schoolName, logoSrc, from, to, scopeLabel,
}) {
  return (
    <div className="report-document">
      <div className="report-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="report-document-logo" />}
        <div>
          <p className="report-document-school">{schoolName || 'School'}</p>
          <h3 className="report-document-title">Expense Report</h3>
          <p className="report-document-scope">
            {formatDate(from)} – {formatDate(to)}{scopeLabel ? `  ·  ${scopeLabel}` : ''}
          </p>
        </div>
      </div>

      <div className="report-summary-grid">
        <div className="report-stat">
          <span className="report-stat-label">Expenses</span>
          <span className="report-stat-value">{expenses.length}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Total spent</span>
          <span className="report-stat-value">{formatGHS(totalPesewas)}</span>
        </div>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th className="cell-index">#</th>
              <th>Date</th>
              <th>Item</th>
              <th>Description</th>
              <th>Requested by</th>
              <th>Method</th>
              <th className="cell-amount">Amount</th>
            </tr>
          </thead>
          <tbody>
            {expenses.map((expense, index) => (
              <tr key={expense.id}>
                <td className="cell-index">{index + 1}</td>
                <td>{formatDate(expense.paidDate)}</td>
                <td>{expense.ExpenseItem?.name || '—'}</td>
                <td>{expense.description}</td>
                <td className="cell-muted">{expense.requestedBy?.fullName || expense.requestedBy?.email || '—'}</td>
                <td>{PAYMENT_METHOD_LABELS[expense.paymentMethod] || expense.paymentMethod}</td>
                <td className="cell-amount">{formatGHS(expense.amountPesewas)}</td>
              </tr>
            ))}
            {expenses.length === 0 && (
              <tr>
                <td colSpan={7} className="cell-muted">No approved expenses recorded for this period.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="report-document-footer">
        <span>Generated {formatDateTime(new Date())}</span>
        <span>{expenses.length} expense{expenses.length === 1 ? '' : 's'}</span>
      </div>
    </div>
  );
}
