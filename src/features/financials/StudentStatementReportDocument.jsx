import { formatGHS } from '../../lib/formatCurrency';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { buildStatementEntries } from './statementEntries';

export function StudentStatementReportDocument({
  student, bills, payments, openingBalancePesewas, closingBalancePesewas, schoolName, logoSrc, from, to,
}) {
  const entries = buildStatementEntries(bills, payments, openingBalancePesewas);
  const studentLabel = student ? `${student.fullName} (${student.studentNumber})` : '';

  return (
    <div className="report-document">
      <div className="report-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="report-document-logo" />}
        <div>
          <p className="report-document-school">{schoolName || 'School'}</p>
          <h3 className="report-document-title">Student Financial Statement</h3>
          <p className="report-document-scope">
            {studentLabel}{student?.classLabel ? `  ·  ${student.classLabel}` : ''}
            <br />
            {formatDate(from)} – {formatDate(to)}
          </p>
        </div>
      </div>

      <div className="report-summary-grid">
        <div className="report-stat">
          <span className="report-stat-label">Balance brought forward</span>
          <span className="report-stat-value">{formatGHS(openingBalancePesewas)}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Billed this period</span>
          <span className="report-stat-value">{formatGHS(bills.reduce((sum, b) => sum + b.totalPesewas, 0))}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Paid this period</span>
          <span className="report-stat-value">{formatGHS(payments.reduce((sum, p) => sum + p.amountPesewas, 0))}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Balance carried forward</span>
          <span className="report-stat-value">{formatGHS(closingBalancePesewas)}</span>
        </div>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Date</th>
              <th>Description</th>
              <th className="cell-amount">Bill (Dr)</th>
              <th className="cell-amount">Payment (Cr)</th>
              <th className="cell-amount">Balance</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td></td>
              <td>{formatDate(from)}</td>
              <td>Balance brought forward</td>
              <td className="cell-amount">—</td>
              <td className="cell-amount">—</td>
              <td className="cell-amount">{formatGHS(openingBalancePesewas)}</td>
            </tr>
            {entries.map((entry, index) => (
              <tr key={`${entry.date}-${entry.description}-${index}`}>
                <td className="cell-muted">{index + 1}</td>
                <td>{formatDate(entry.date)}</td>
                <td>{entry.description}</td>
                <td className="cell-amount">{entry.debitPesewas ? formatGHS(entry.debitPesewas) : '—'}</td>
                <td className="cell-amount">{entry.creditPesewas ? formatGHS(entry.creditPesewas) : '—'}</td>
                <td className="cell-amount">{formatGHS(entry.balancePesewas)}</td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr>
                <td colSpan={6} className="cell-muted">No bills or payments in this period.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="report-document-footer">
        <span>Generated {formatDateTime(new Date())}</span>
        <span>Closing balance: {formatGHS(closingBalancePesewas)}</span>
      </div>
    </div>
  );
}
