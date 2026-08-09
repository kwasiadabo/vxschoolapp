import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchStudentDropoffHistory, fetchStudentTransport } from './api';
import { fetchStudents } from '../students/api';
import { SearchableSelect } from '../../components/SearchableSelect';
import { formatDate } from '../../lib/formatDate';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, HistoryIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];

function monthsAgo(n) {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return d.toISOString().slice(0, 10);
}

function mapUrl(latitude, longitude) {
  if (latitude === null || latitude === undefined || longitude === null || longitude === undefined) return null;
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

function formatTime(dateTimeString) {
  return new Date(dateTimeString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function DropoffHistoryPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [studentId, setStudentId] = useState('');
  const [from, setFrom] = useState(monthsAgo(1));
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));

  const { data: students = EMPTY_ARRAY } = useQuery({ queryKey: ['students', 'ACTIVE'], queryFn: () => fetchStudents('ACTIVE') });
  // Only students ever subscribed to transport can have drop-off history —
  // searching the whole school here would just be full of students who
  // could never have a result.
  const { data: transportRoster = EMPTY_ARRAY } = useQuery({ queryKey: ['student-transport'], queryFn: () => fetchStudentTransport() });
  const subscribedStudentIds = new Set(transportRoster.map((r) => r.studentId));
  const studentOptions = students
    .filter((s) => subscribedStudentIds.has(s.id))
    .map((s) => ({ value: s.id, label: `${s.fullName} (${s.studentNumber})` }));

  const { data: report, isLoading } = useQuery({
    queryKey: ['transport-dropoff-history', studentId, from, to],
    queryFn: () => fetchStudentDropoffHistory({ studentId, from, to }),
    enabled: !!studentId,
  });

  const records = report?.records || EMPTY_ARRAY;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><HistoryIcon /></span>
        <div className="page-header-text">
          <h2>Drop-off History</h2>
          <p className="page-subhead">
            A student's recorded drop-offs over a date range, drawn from the Drop-off Recording check-in. Each entry
            includes the time and, if the driver&apos;s device allowed it, the location it was recorded from.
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
              <label id="dropoff-history-student-label">Student</label>
              <SearchableSelect
                options={studentOptions}
                value={studentId}
                onChange={setStudentId}
                placeholder="Select student"
                ariaLabelledBy="dropoff-history-student-label"
              />
            </div>
            <div className="form-field">
              <label htmlFor="dropoff-history-from">From</label>
              <DatePicker id="dropoff-history-from" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="dropoff-history-to">To</label>
              <DatePicker id="dropoff-history-to" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
        </PageCard.Header>

        <PageCard.Body>
          {!studentId ? (
            <p className="cell-muted">Select a student to see their drop-off history.</p>
          ) : isLoading ? (
            <p>Loading…</p>
          ) : (
            <>
              <div className="report-summary-grid">
                <div className="report-stat">
                  <span className="report-stat-label">Drop-offs recorded</span>
                  <span className="report-stat-value">{report.summary.totalCount}</span>
                </div>
              </div>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>#</th><th>Date</th><th>Time</th><th>Vehicle</th><th>Location</th><th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((record, index) => (
                      <tr key={`${record.date}-${index}`}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>{formatDate(record.date)}</td>
                        <td className="cell-muted">{formatTime(record.droppedOffAt)}</td>
                        <td className="cell-muted">{record.vehicleName || '—'}</td>
                        <td className="cell-muted">
                          {mapUrl(record.latitude, record.longitude) ? (
                            <a href={mapUrl(record.latitude, record.longitude)} target="_blank" rel="noreferrer">View on map</a>
                          ) : '—'}
                        </td>
                        <td className="cell-muted">{record.notes || '—'}</td>
                      </tr>
                    ))}
                    {records.length === 0 && (
                      <tr>
                        <td colSpan={6} className="cell-muted">No drop-off records in this date range.</td>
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
