import { formatGHS } from '../../lib/formatCurrency';
import { formatDateTime } from '../../lib/formatDate';

export function DebtorsReportDocument({
  debtors, totalOutstandingPesewas, schoolName, logoSrc, scopeLabel,
}) {
  return (
    <div className="report-document">
      <div className="report-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="report-document-logo" />}
        <div>
          <p className="report-document-school">{schoolName || 'School'}</p>
          <h3 className="report-document-title">Debtors Report</h3>
          <p className="report-document-scope">{scopeLabel || 'All classes'}</p>
        </div>
      </div>

      <div className="report-summary-grid">
        <div className="report-stat">
          <span className="report-stat-label">Debtors</span>
          <span className="report-stat-value">{debtors.length}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Total billed</span>
          <span className="report-stat-value">{formatGHS(debtors.reduce((sum, d) => sum + d.billedPesewas, 0))}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Total paid</span>
          <span className="report-stat-value">{formatGHS(debtors.reduce((sum, d) => sum + d.paidPesewas, 0))}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Total outstanding</span>
          <span className="report-stat-value">{formatGHS(totalOutstandingPesewas)}</span>
        </div>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th className="cell-index">#</th>
              <th>Student</th>
              <th>Class</th>
              <th>Emergency contact</th>
              <th>Parent email</th>
              <th className="cell-amount">Billed</th>
              <th className="cell-amount">Paid</th>
              <th className="cell-amount">Balance</th>
            </tr>
          </thead>
          <tbody>
            {debtors.map((d, index) => (
              <tr key={d.student.id}>
                <td className="cell-index">{index + 1}</td>
                <td>
                  {d.student.fullName}{' '}
                  <span className="cell-muted">({d.student.studentNumber})</span>
                </td>
                <td>{d.classInfo ? [d.classInfo.levelName, d.classInfo.className].filter(Boolean).join(' — ') : '—'}</td>
                <td className="cell-muted">
                  {d.student.emergencyContactName} · {d.student.emergencyContactPhone}
                </td>
                <td className="cell-muted">
                  {[...new Set(d.parents.map((p) => p.email).filter(Boolean))].join(', ') || '—'}
                </td>
                <td className="cell-amount cell-muted">{formatGHS(d.billedPesewas)}</td>
                <td className="cell-amount cell-muted">{formatGHS(d.paidPesewas)}</td>
                <td className="cell-amount">{formatGHS(d.balancePesewas)}</td>
              </tr>
            ))}
            {debtors.length === 0 && (
              <tr>
                <td colSpan={8} className="cell-muted">No outstanding balances for this scope.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="report-document-footer">
        <span>Generated {formatDateTime(new Date())}</span>
        <span>{debtors.length} debtor{debtors.length === 1 ? '' : 's'}</span>
      </div>
    </div>
  );
}
