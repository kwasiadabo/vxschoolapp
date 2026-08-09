import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchStudentPickupHistory, fetchStudentTransport } from './api';
import { fetchStudents } from '../students/api';
import { SearchableSelect } from '../../components/SearchableSelect';
import { formatDate } from '../../lib/formatDate';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, ClipboardCheckIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];
const STATUS_LABELS = { PICKED_UP: 'Picked up', MISSED: 'Missed' };
const STATUS_BADGE_CLASS = { PICKED_UP: 'badge-status-active', MISSED: 'badge-status-withdrawn' };

function monthsAgo(n) {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return d.toISOString().slice(0, 10);
}

export function PickupReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [studentId, setStudentId] = useState('');
  const [from, setFrom] = useState(monthsAgo(1));
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));

  const { data: students = EMPTY_ARRAY } = useQuery({ queryKey: ['students', 'ACTIVE'], queryFn: () => fetchStudents('ACTIVE') });
  // Only students ever subscribed to transport ever generate pickup records
  // — searching the whole school here would just be full of students who
  // could never have a result.
  const { data: transportRoster = EMPTY_ARRAY } = useQuery({ queryKey: ['student-transport'], queryFn: () => fetchStudentTransport() });
  const subscribedStudentIds = new Set(transportRoster.map((r) => r.studentId));
  const studentOptions = students
    .filter((s) => subscribedStudentIds.has(s.id))
    .map((s) => ({ value: s.id, label: `${s.fullName} (${s.studentNumber})` }));

  const { data: report, isLoading } = useQuery({
    queryKey: ['transport-pickup-history', studentId, from, to],
    queryFn: () => fetchStudentPickupHistory({ studentId, from, to }),
    enabled: !!studentId,
  });

  const records = report?.records || EMPTY_ARRAY;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><ClipboardCheckIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Pickup Report</h2>
          <p className="page-subhead">
            A student's recorded pickups and misses over a date range, drawn from the daily Pickup Records check-in.
            A run of misses in a row is usually the first sign something&apos;s wrong with a pickup arrangement.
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

      <PageCard>
        <PageCard.Header>
          <div className="fee-amount-scope-row">
            <div className="form-field">
              <label id="pickup-report-student-label">Student</label>
              <SearchableSelect
                options={studentOptions}
                value={studentId}
                onChange={setStudentId}
                placeholder="Select student"
                ariaLabelledBy="pickup-report-student-label"
              />
            </div>
            <div className="form-field">
              <label htmlFor="pickup-report-from">From</label>
              <DatePicker id="pickup-report-from" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="pickup-report-to">To</label>
              <DatePicker id="pickup-report-to" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
        </PageCard.Header>

        <PageCard.Body>
          {!studentId ? (
            <p className="cell-muted">Select a student to see their pickup history.</p>
          ) : isLoading ? (
            <p>Loading…</p>
          ) : (
            <>
              <div className="report-summary-grid">
                <div className="report-stat">
                  <span className="report-stat-label">Picked up</span>
                  <span className="report-stat-value">{report.summary.pickedUpCount}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Missed</span>
                  <span className="report-stat-value">{report.summary.missedCount}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Pickup rate</span>
                  <span className="report-stat-value">{report.summary.pickupRatePercent}%</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Days recorded</span>
                  <span className="report-stat-value">{report.summary.totalCount}</span>
                </div>
              </div>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>#</th><th>Date</th><th>Vehicle</th><th>Status</th><th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((record, index) => (
                      <tr key={`${record.date}-${index}`}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>{formatDate(record.date)}</td>
                        <td className="cell-muted">{record.vehicleName || '—'}</td>
                        <td>
                          <span className={`badge ${STATUS_BADGE_CLASS[record.status]}`}>{STATUS_LABELS[record.status]}</span>
                        </td>
                        <td className="cell-muted">{record.notes || '—'}</td>
                      </tr>
                    ))}
                    {records.length === 0 && (
                      <tr>
                        <td colSpan={5} className="cell-muted">No pickup records in this date range.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
