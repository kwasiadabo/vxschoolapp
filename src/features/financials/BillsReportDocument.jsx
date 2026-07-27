import { formatGHS } from '../../lib/formatCurrency';
import { formatDateTime } from '../../lib/formatDate';

export function BillsReportDocument({
  bills, summary, schoolName, logoSrc, academicYearName, termName, scopeLabel,
}) {
  const scopeLine = [academicYearName, termName, scopeLabel].filter(Boolean).join(' — ');

  return (
    <div className="report-document">
      <div className="report-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="report-document-logo" />}
        <div>
          <p className="report-document-school">{schoolName || 'School'}</p>
          <h3 className="report-document-title">Bills Report</h3>
          {scopeLine && <p className="report-document-scope">{scopeLine}</p>}
        </div>
      </div>

      {summary && (
        <div className="report-summary-grid">
          <div className="report-stat">
            <span className="report-stat-label">Total bills</span>
            <span className="report-stat-value">{bills.length}</span>
          </div>
          <div className="report-stat">
            <span className="report-stat-label">Billed students</span>
            <span className="report-stat-value">{summary.billedStudents}</span>
          </div>
          <div className="report-stat">
            <span className="report-stat-label">Confirmed total</span>
            <span className="report-stat-value">{formatGHS(summary.confirmedPesewas)}</span>
          </div>
          <div className="report-stat">
            <span className="report-stat-label">Arrears</span>
            <span className="report-stat-value">{formatGHS(summary.totalArrearsPesewas)}</span>
          </div>
        </div>
      )}

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th className="cell-index">#</th>
              <th>Student</th>
              <th>Class</th>
              <th className="cell-amount">Total</th>
            </tr>
          </thead>
          <tbody>
            {bills.map((bill, index) => (
              <tr key={bill.id}>
                <td className="cell-index">{index + 1}</td>
                <td>
                  {bill.Student?.fullName}{' '}
                  <span className="cell-muted">({bill.Student?.studentNumber})</span>
                </td>
                <td>{bill.classInfo ? [bill.classInfo.levelName, bill.classInfo.className].filter(Boolean).join(' — ') : '—'}</td>
                <td className="cell-amount">{formatGHS(bill.totalPesewas)}</td>
              </tr>
            ))}
            {bills.length === 0 && (
              <tr>
                <td colSpan={4} className="cell-muted">No confirmed bills for this scope.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="report-document-footer">
        <span>Generated {formatDateTime(new Date())}</span>
        <span>{bills.length} bill{bills.length === 1 ? '' : 's'}</span>
      </div>
    </div>
  );
}
