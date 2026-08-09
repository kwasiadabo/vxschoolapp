import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchGateLogDailyReport } from './api';
import { generateGateLogReportPdf } from './reportPdf';
import { exportRowsAsCsv } from '../../lib/exportCsv';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { PageCard } from '../../components/PageCard';
import { DatePicker } from '../../components/DatePicker';
import { ChevronIcon, DocumentChartIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

const STATUS_LABELS = { NOT_IN: 'Not yet in', CHECKED_IN: 'Checked in', CHECKED_OUT: 'Checked out' };
const STATUS_BADGE_CLASS = {
  NOT_IN: 'badge-status-open', CHECKED_IN: 'badge-status-active', CHECKED_OUT: 'badge-status-resolved',
};

function today() {
  return new Date().toISOString().slice(0, 10);
}

function formatTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
}

function pickedUpByLabel(student) {
  return student.checkedOutByName || (student.status === 'CHECKED_OUT' ? 'Left on their own' : '—');
}

function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

// Whole-school daily oversight — same "one row per class" shape as
// DailyAttendanceOverviewPage, just one row per student here since a gate
// event isn't class-scoped in the first place. A single day (from === to,
// the default) shows every active student including who's not yet in; a
// real range switches the backend to an events-only view (one row per
// student per day that actually checked in/out) and this page adds a Date
// column to tell those rows apart.
export function GateLogDailyReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();
  const [exporting, setExporting] = useState(false);

  const [range, setRange] = useState({ from: today(), to: today() });
  const [search, setSearch] = useState('');
  const isRangeReport = range.from !== range.to;

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ['gate-log-daily-report', range.from, range.to, search],
    queryFn: () => fetchGateLogDailyReport({ from: range.from, to: range.to, search: search.trim() || undefined }),
    enabled: !!range.from && !!range.to,
  });

  const summary = data?.summary;
  const students = data?.students || EMPTY_ARRAY;

  const scopeLabel = isRangeReport ? `${formatDate(range.from)} – ${formatDate(range.to)}` : formatDate(range.from);
  const logoUrl = user?.schoolLogoUrl || null;

  const handleExportCsv = () => exportRowsAsCsv({
    filename: `gate-log-daily-report-${range.from}-to-${range.to}`,
    columns: [
      ...(isRangeReport ? [{ label: 'Date', accessor: (r) => formatDate(r.date) }] : []),
      { label: 'Student', accessor: (r) => r.fullName },
      { label: 'Student #', accessor: (r) => r.studentNumber },
      { label: 'Status', accessor: (r) => STATUS_LABELS[r.status] },
      { label: 'Checked in', accessor: (r) => formatTime(r.checkedInAt) },
      { label: 'Checked out', accessor: (r) => formatTime(r.checkedOutAt) },
      { label: 'Picked up by', accessor: (r) => pickedUpByLabel(r) },
      { label: 'Unauthorized pickup', accessor: (r) => (r.wasUnauthorizedPickup ? 'Yes' : '') },
    ],
    rows: students,
  });

  const handleDownloadPdf = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateGateLogReportPdf({
        title: 'Gate Log Daily Report',
        schoolName: user?.schoolName,
        logoDataUrl,
        scopeLines: [scopeLabel],
        summaryStats: [
          { label: 'Checked in', value: String(summary?.checkedIn ?? 0) },
          { label: 'Checked out', value: String(summary?.checkedOut ?? 0) },
          { label: 'Not yet picked up', value: String(summary?.notYetPickedUp ?? 0) },
          { label: 'Unauthorized pickups', value: String(summary?.unauthorizedPickups ?? 0) },
        ],
        head: [[
          ...(isRangeReport ? ['Date'] : []),
          'Student', 'Student #', 'Status', 'Checked in', 'Checked out', 'Picked up by',
        ]],
        rows: students.map((s) => [
          ...(isRangeReport ? [formatDate(s.date)] : []),
          s.fullName, s.studentNumber, STATUS_LABELS[s.status], formatTime(s.checkedInAt), formatTime(s.checkedOutAt),
          pickedUpByLabel(s),
        ]),
        filenameParts: ['gate-log-daily-report', range.from, range.to],
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><DocumentChartIcon /></span>
        <div className="page-header-text">
          <h2>Gate Log Daily Report</h2>
          <p className="page-subhead">Every student&apos;s check-in/check-out status for one day, and who&apos;s still on site.</p>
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

      <PageCard>
        <PageCard.Header>
          <div className="fee-amount-scope-row">
            <div className="form-field">
              <label htmlFor="gate-log-report-from">From</label>
              <DatePicker
                id="gate-log-report-from"
                value={range.from}
                onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
                max={range.to || today()}
              />
            </div>
            <div className="form-field">
              <label htmlFor="gate-log-report-to">To</label>
              <DatePicker
                id="gate-log-report-to"
                value={range.to}
                onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
                min={range.from}
                max={today()}
              />
            </div>
            <div className="form-field">
              <label htmlFor="gate-log-report-search">Search</label>
              <input
                id="gate-log-report-search"
                className="filter-search"
                placeholder="Search by student name or number"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </PageCard.Header>

        <PageCard.Body>
          {isLoading ? (
            <p>Loading…</p>
          ) : (
            <>
              <div className="report-summary-grid gate-log-summary-grid">
                <div className="report-stat">
                  <span className="report-stat-label">Checked in</span>
                  <span className="report-stat-value">{summary?.checkedIn ?? 0}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Checked out</span>
                  <span className="report-stat-value">{summary?.checkedOut ?? 0}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Not yet picked up</span>
                  <span className="report-stat-value">{summary?.notYetPickedUp ?? 0}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Unauthorized pickups</span>
                  <span className="report-stat-value">{summary?.unauthorizedPickups ?? 0}</span>
                </div>
              </div>

              <div className="report-preview-toolbar">
                <p className="cell-muted">
                  {students.length} record{students.length === 1 ? '' : 's'} — {scopeLabel}
                </p>
                <div className="row-actions">
                  <button type="button" onClick={printReport}>Print</button>
                  <button type="button" onClick={handleExportCsv}>Export Excel</button>
                  <button type="button" onClick={handleDownloadPdf} disabled={exporting}>
                    {exporting ? 'Preparing PDF…' : 'Download PDF'}
                  </button>
                </div>
              </div>

              <div className="report-print-area">
                <div className="report-document">
                  <div className="report-document-header">
                    {logoUrl && <img src={logoUrl} alt="" className="report-document-logo" />}
                    <div>
                      <p className="report-document-school">{user?.schoolName || 'School'}</p>
                      <h3 className="report-document-title">Gate Log Daily Report</h3>
                      <p className="report-document-scope">{scopeLabel}</p>
                    </div>
                  </div>

                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>#</th>
                          {isRangeReport && <th>Date</th>}
                          <th>Student</th>
                          <th>Student #</th>
                          <th>Status</th>
                          <th>Checked in</th>
                          <th>Checked out</th>
                          <th>Picked up by</th>
                        </tr>
                      </thead>
                      <tbody>
                        {students.map((student, index) => (
                          <tr key={isRangeReport ? `${student.id}-${student.date}` : student.id}>
                            <td className="cell-muted">{index + 1}</td>
                            {isRangeReport && <td className="cell-muted">{formatDate(student.date)}</td>}
                            <td>{student.fullName}</td>
                            <td className="cell-muted">{student.studentNumber}</td>
                            <td>
                              <span className={`badge ${STATUS_BADGE_CLASS[student.status]}`}>{STATUS_LABELS[student.status]}</span>
                            </td>
                            <td className="cell-muted">{formatTime(student.checkedInAt)}</td>
                            <td className="cell-muted">{formatTime(student.checkedOutAt)}</td>
                            <td className="cell-muted">
                              {pickedUpByLabel(student)}
                              {student.wasUnauthorizedPickup && (
                                <span className="badge badge-status-open" style={{ marginLeft: 6 }}>Unlisted</span>
                              )}
                            </td>
                          </tr>
                        ))}
                        {students.length === 0 && (
                          <tr>
                            <td colSpan={isRangeReport ? 8 : 7} className="cell-muted">No students match this filter.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="report-document-footer">
                    <span>Generated {formatDateTime(new Date())}</span>
                    <span>{students.length} record{students.length === 1 ? '' : 's'}</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
