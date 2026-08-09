import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchStaff } from './api';
import { StaffListReportDocument } from './StaffListReportDocument';
import { generateStaffListReportPdf } from './staffListReportPdf';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { formatDate } from '../../lib/formatDate';
import { ChevronIcon, DirectoryIcon } from '../../app/AppLayout';

const POSITIONS = [
  'Headteacher',
  'Headmaster',
  'Assistant Headteacher',
  'Assistant Headmaster',
  'Teacher',
  'Administrator',
  'Accountant',
  'Secretary',
  'Librarian',
  'Store Keeper',
  'Cleaner',
  'Security',
  'Cook',
  'Driver',
  'Nurse',
  'Other',
];

const STAFF_TYPE_LABELS = {
  TEACHING: 'Teaching',
  NON_TEACHING: 'Non-Teaching',
};

const STATUS_LABELS = {
  ACTIVE: 'Active',
  SEPARATED: 'Separated',
};

const emptyFilters = {
  status: 'all', staffType: 'all', position: 'all', search: '',
};

// Printing reuses the shared "printing-document" print mechanism (see
// index.css's @media print block) — reveals .report-print-area rather than
// a modal.
function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

export function StaffListReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();

  const [filters, setFilters] = useState(emptyFilters);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const { data: staff = [], isLoading } = useQuery({
    queryKey: ['staff'],
    queryFn: () => fetchStaff(),
  });

  const filteredStaff = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return staff.filter((member) => {
      if (query && !member.fullName.toLowerCase().includes(query)) return false;
      if (filters.status !== 'all' && member.status !== filters.status) return false;
      if (filters.staffType !== 'all' && member.staffType !== filters.staffType) return false;
      if (filters.position !== 'all' && member.position !== filters.position) return false;
      return true;
    });
  }, [staff, filters]);

  const hasActiveFilters = filters.search || filters.status !== 'all' || filters.staffType !== 'all' || filters.position !== 'all';

  const activeCount = filteredStaff.filter((m) => m.status === 'ACTIVE').length;
  const separatedCount = filteredStaff.filter((m) => m.status === 'SEPARATED').length;

  const scopeParts = [];
  if (filters.status !== 'all') scopeParts.push(STATUS_LABELS[filters.status]);
  if (filters.staffType !== 'all') scopeParts.push(STAFF_TYPE_LABELS[filters.staffType]);
  if (filters.position !== 'all') scopeParts.push(filters.position);
  const scopeLabel = scopeParts.length ? scopeParts.join(' · ') : 'All staff';

  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateStaffListReportPdf({
        staff: filteredStaff,
        schoolName: user?.schoolName,
        logoDataUrl,
        scopeLabel,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="report-page-cards-blue">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><DirectoryIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Staff List Report</h2>
          <p className="page-subhead">
            A full roster of staff, with filters to narrow the scope before printing or exporting. Search by name or
            filter by position and status to build exactly the list you need.
          </p>
        </div>
        <button
          type="button"
          className="page-header-toggle"
          onClick={() => setHeaderExpanded((v) => !v)}
          aria-expanded={headerExpanded}
          aria-label={headerExpanded ? 'Collapse header' : 'Expand header'}
        >
          <ChevronIcon open={headerExpanded} />
        </button>
      </div>

      <div className="table-toolbar">
        <input
          className="table-search"
          placeholder="Search by name"
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
        />
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="all">All statuses</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <select value={filters.staffType} onChange={(e) => setFilters({ ...filters, staffType: e.target.value })}>
          <option value="all">All types</option>
          {Object.entries(STAFF_TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <select value={filters.position} onChange={(e) => setFilters({ ...filters, position: e.target.value })}>
          <option value="all">All positions</option>
          {POSITIONS.map((position) => (
            <option key={position} value={position}>{position}</option>
          ))}
        </select>
        {hasActiveFilters && (
          <button type="button" onClick={() => setFilters(emptyFilters)}>Clear filters</button>
        )}
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          <div className="dashboard-grid">
            <div className="dashboard-card">
              <span className="dashboard-card-label">Total staff</span>
              <p className="dashboard-card-main">{filteredStaff.length}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Active</span>
              <p className="dashboard-card-main">{activeCount}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Separated</span>
              <p className="dashboard-card-main">{separatedCount}</p>
            </div>
          </div>

          <div className="report-preview-toolbar">
            <p className="cell-muted">{scopeLabel} — {filteredStaff.length} staff member{filteredStaff.length === 1 ? '' : 's'}</p>
            <div className="row-actions">
              <button type="button" onClick={printReport}>Print</button>
              <button type="button" onClick={handleDownload} disabled={exporting}>
                {exporting ? 'Preparing PDF…' : 'Download PDF'}
              </button>
            </div>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>#</th>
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
                {filteredStaff.map((member, index) => (
                  <tr key={member.id}>
                    <td className="cell-muted">{index + 1}</td>
                    <td>{member.fullName}</td>
                    <td>{member.position}</td>
                    <td>{STAFF_TYPE_LABELS[member.staffType] || member.staffType}</td>
                    <td>
                      <span className={`badge badge-status-${member.status.toLowerCase()}`}>
                        {STATUS_LABELS[member.status] || member.status}
                      </span>
                    </td>
                    <td className="cell-muted">{formatDate(member.dateHired)}</td>
                    <td className="cell-muted">{member.phone || '—'}</td>
                    <td className="cell-muted">{member.email || '—'}</td>
                  </tr>
                ))}
                {filteredStaff.length === 0 && (
                  <tr>
                    <td colSpan={8} className="cell-muted">No staff match these filters.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="report-print-area">
            <StaffListReportDocument
              staff={filteredStaff}
              schoolName={user?.schoolName}
              logoSrc={logoUrl}
              scopeLabel={scopeLabel}
            />
          </div>
        </>
      )}
    </div>
  );
}
