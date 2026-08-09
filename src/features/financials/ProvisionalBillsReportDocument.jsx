import { formatGHS } from '../../lib/formatCurrency';
import { formatDateOrDash, formatDateTime } from '../../lib/formatDate';

// Same header/summary-stats/report-document shape as
// students/AdmissionPaymentsReportDocument.jsx, with a "By class" breakdown
// table ahead of the full listing — mirrors the on-screen "Promotion run
// detail" modal's Promoted/Graduated/Skipped-then-By-class-then-students
// layout (see students/promotionPdf.js for the matching PDF export).
export function ProvisionalBillsReportDocument({
  bills, byClass, totalPesewas, schoolName, logoSrc, scopeLabel,
  listBills, search, onSearchChange, classFilter, onClassFilterChange, onExport, exporting,
  onPrint, onDownload, exportingReport, onConfirmBills, confirmPending,
}) {
  const rows = listBills || bills;
  return (
    <div className="report-document">
      <div className="report-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="report-document-logo" />}
        <div>
          <p className="report-document-school">{schoolName || 'School'}</p>
          <h3 className="report-document-title">Provisional Bills Report</h3>
          <p className="report-document-scope">{scopeLabel}</p>
        </div>
      </div>

      <div className="report-summary-grid">
        <div className="report-stat">
          <span className="report-stat-label">Provisional bills</span>
          <span className="report-stat-value">{bills.length}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Classes</span>
          <span className="report-stat-value">{byClass.length}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Total billed</span>
          <span className="report-stat-value">{formatGHS(totalPesewas)}</span>
        </div>
      </div>

      <div className="page-header-row report-document-no-print report-document-section-row">
        <h4>By class</h4>
        <div className="table-toolbar-actions">
          {onPrint && (
            <button type="button" onClick={onPrint} disabled={bills.length === 0}>
              Print
            </button>
          )}
          {onDownload && (
            <button type="button" onClick={onDownload} disabled={exportingReport || bills.length === 0}>
              {exportingReport ? 'Preparing PDF…' : 'Download PDF'}
            </button>
          )}
        </div>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Class</th>
              <th className="cell-amount">Bills</th>
              <th className="cell-amount">Total</th>
            </tr>
          </thead>
          <tbody>
            {byClass.map((row) => (
              <tr key={row.key}>
                <td>{row.label}</td>
                <td className="cell-amount">{row.count}</td>
                <td className="cell-amount">{formatGHS(row.totalPesewas)}</td>
              </tr>
            ))}
            {byClass.length === 0 && (
              <tr>
                <td colSpan={3} className="cell-muted">No provisional bills for this period.</td>
              </tr>
            )}
          </tbody>
          {byClass.length > 0 && (
            <tfoot>
              <tr>
                <td><strong>Total</strong></td>
                <td className="cell-amount"><strong>{bills.length}</strong></td>
                <td className="cell-amount"><strong>{formatGHS(totalPesewas)}</strong></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <div className="page-header-row report-document-no-print report-document-section-row">
        <h4>All provisional bills</h4>
        <div className="table-toolbar-actions">
          <input
            type="text"
            className="table-search"
            placeholder="Search by name or student number"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          {onClassFilterChange && (
            <select
              className="class-level-select"
              value={classFilter}
              onChange={(e) => onClassFilterChange(e.target.value)}
            >
              <option value="all">All classes</option>
              {byClass.map((row) => (
                <option key={row.key} value={row.key}>{row.label}</option>
              ))}
            </select>
          )}
          {onExport && (
            <button type="button" onClick={onExport} disabled={exporting || rows.length === 0}>
              {exporting ? 'Preparing PDF…' : 'Export'}
            </button>
          )}
        </div>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th className="cell-index">#</th>
              <th>Class</th>
              <th>Student</th>
              <th>Generated</th>
              <th className="cell-amount">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((bill, index) => (
              <tr key={bill.id}>
                <td className="cell-index">{index + 1}</td>
                <td>{bill.classInfo ? [bill.classInfo.levelName, bill.classInfo.className].filter(Boolean).join(' — ') : '—'}</td>
                <td>
                  {bill.Student?.fullName}{' '}
                  <span className="cell-muted">({bill.Student?.studentNumber})</span>
                </td>
                <td>{formatDateOrDash(bill.createdAt)}</td>
                <td className="cell-amount">{formatGHS(bill.totalPesewas)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="cell-muted">
                  {bills.length === 0 ? 'No provisional bills for this period.' : 'No bills match the current filters.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {onConfirmBills && (
        <div className="report-document-no-print" style={{ marginTop: '12px' }}>
          <button
            type="button"
            onClick={() => onConfirmBills(rows.map((bill) => bill.id))}
            disabled={confirmPending || rows.length === 0}
          >
            {confirmPending ? 'Confirming…' : `Confirm ${rows.length} bill${rows.length === 1 ? '' : 's'} to ledger`}
          </button>
        </div>
      )}

      <div className="report-document-footer">
        <span>Generated {formatDateTime(new Date())}</span>
        <span>{bills.length} bill{bills.length === 1 ? '' : 's'}</span>
      </div>
    </div>
  );
}
