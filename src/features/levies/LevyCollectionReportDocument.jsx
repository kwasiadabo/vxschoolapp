import { formatGHS } from '../../lib/formatCurrency';
import { formatDateTime } from '../../lib/formatDate';

const STATUS_LABELS = { PAID: 'Paid', PARTIAL: 'Partial', UNPAID: 'Unpaid' };

export function LevyCollectionReportDocument({
  levy, rows, summary, schoolName, logoSrc,
}) {
  return (
    <div className="report-document">
      <div className="report-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="report-document-logo" />}
        <div>
          <p className="report-document-school">{schoolName || 'School'}</p>
          <h3 className="report-document-title">{levy?.name || 'Levy'} — Collection Report</h3>
          <p className="report-document-scope">{levy?.description || ' '}</p>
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
            {rows.map((row, index) => (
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
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="cell-muted">No students in scope for this levy.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="report-document-footer">
        <span>Generated {formatDateTime(new Date())}</span>
        <span>{rows.length} student{rows.length === 1 ? '' : 's'}</span>
      </div>
    </div>
  );
}
