import { formatDate, formatDateTime } from '../../lib/formatDate';

const STAFF_TYPE_LABELS = {
  TEACHING: 'Teaching',
  NON_TEACHING: 'Non-Teaching',
};

const STATUS_LABELS = {
  ACTIVE: 'Active',
  SEPARATED: 'Separated',
};

export function StaffListReportDocument({
  staff, schoolName, logoSrc, scopeLabel,
}) {
  const activeCount = staff.filter((m) => m.status === 'ACTIVE').length;
  const separatedCount = staff.filter((m) => m.status === 'SEPARATED').length;

  return (
    <div className="report-document">
      <div className="report-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="report-document-logo" />}
        <div>
          <p className="report-document-school">{schoolName || 'School'}</p>
          <h3 className="report-document-title">Staff List Report</h3>
          <p className="report-document-scope">{scopeLabel || 'All staff'}</p>
        </div>
      </div>

      <div className="report-summary-grid">
        <div className="report-stat">
          <span className="report-stat-label">Total staff</span>
          <span className="report-stat-value">{staff.length}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Active</span>
          <span className="report-stat-value">{activeCount}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Separated</span>
          <span className="report-stat-value">{separatedCount}</span>
        </div>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th className="cell-index">#</th>
              <th>Name</th>
              <th>Position</th>
              <th>Type</th>
              <th>Status</th>
              <th>Date hired</th>
              <th>Phone</th>
              <th>Email</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((member, index) => (
              <tr key={member.id}>
                <td className="cell-index">{index + 1}</td>
                <td>{member.fullName}</td>
                <td>{member.position}</td>
                <td>{STAFF_TYPE_LABELS[member.staffType] || member.staffType}</td>
                <td>{STATUS_LABELS[member.status] || member.status}</td>
                <td className="cell-muted">{formatDate(member.dateHired)}</td>
                <td className="cell-muted">{member.phone || '—'}</td>
                <td className="cell-muted">{member.email || '—'}</td>
              </tr>
            ))}
            {staff.length === 0 && (
              <tr>
                <td colSpan={8} className="cell-muted">No staff match this scope.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="report-document-footer">
        <span>Generated {formatDateTime(new Date())}</span>
        <span>{staff.length} staff member{staff.length === 1 ? '' : 's'}</span>
      </div>
    </div>
  );
}
