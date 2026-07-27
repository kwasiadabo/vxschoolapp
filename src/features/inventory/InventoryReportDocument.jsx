import { formatDate, formatDateTime } from '../../lib/formatDate';

const STATUS_LABELS = { PENDING: 'Pending', APPROVED: 'Approved', REJECTED: 'Rejected' };

// Mirrors expenses/ExpenseReportDocument.jsx's shared report-document markup
// (same header/summary/footer classes, reused by both print and PDF export),
// swapping in quantity + status instead of a currency amount.
export function InventoryReportDocument({
  requests, totalQuantity, schoolName, logoSrc, from, to, scopeLabel,
}) {
  return (
    <div className="report-document">
      <div className="report-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="report-document-logo" />}
        <div>
          <p className="report-document-school">{schoolName || 'School'}</p>
          <h3 className="report-document-title">Inventory Requests Report</h3>
          <p className="report-document-scope">
            {formatDate(from)} – {formatDate(to)}{scopeLabel ? `  ·  ${scopeLabel}` : ''}
          </p>
        </div>
      </div>

      <div className="report-summary-grid">
        <div className="report-stat">
          <span className="report-stat-label">Requests</span>
          <span className="report-stat-value">{requests.length}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Total quantity</span>
          <span className="report-stat-value">{totalQuantity.toLocaleString()}</span>
        </div>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th className="cell-index">#</th>
              <th>Date</th>
              <th>Item</th>
              <th>Quantity</th>
              <th>Purpose</th>
              <th>Requested by</th>
              <th>Status</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((request, index) => (
              <tr key={request.id}>
                <td className="cell-index">{index + 1}</td>
                <td>{formatDate(request.createdAt)}</td>
                <td>{request.InventoryItem?.name || '—'}</td>
                <td>{request.quantity} {request.InventoryItem?.unit}</td>
                <td>{request.purpose}</td>
                <td className="cell-muted">{request.requestedBy?.fullName || request.requestedBy?.email || '—'}</td>
                <td>{STATUS_LABELS[request.status] || request.status}</td>
                <td className="cell-muted">
                  {request.status === 'APPROVED' && request.fulfilmentStatus === 'ISSUED' && (
                    <>Issued {formatDate(request.issuedAt)} by {request.issuedBy?.fullName || request.issuedBy?.email}</>
                  )}
                  {request.status === 'APPROVED' && request.fulfilmentStatus === 'UNFULFILLED' && 'Awaiting issue'}
                  {request.status === 'REJECTED' && `"${request.rejectionReason}"`}
                  {request.status === 'PENDING' && '—'}
                </td>
              </tr>
            ))}
            {requests.length === 0 && (
              <tr>
                <td colSpan={8} className="cell-muted">No inventory requests recorded for this period.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="report-document-footer">
        <span>Generated {formatDateTime(new Date())}</span>
        <span>{requests.length} request{requests.length === 1 ? '' : 's'}</span>
      </div>
    </div>
  );
}
