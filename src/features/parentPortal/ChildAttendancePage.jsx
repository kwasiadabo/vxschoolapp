import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { fetchChildren, fetchChildAttendance } from './api';
import { fetchAcademicYears, fetchTerms } from '../academic/api';
import { formatDate } from '../../lib/formatDate';
import { PageCard } from '../../components/PageCard';
import { AttendanceIcon, ChevronIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

const STATUS_LABELS = { PRESENT: 'Present', LATE: 'Late', ABSENT: 'Absent' };

export function ChildAttendancePage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { studentId } = useParams();

  const [academicYearId, setAcademicYearId] = useState('');
  const [termId, setTermId] = useState('');

  const { data: children = EMPTY_ARRAY } = useQuery({ queryKey: ['parent-children'], queryFn: fetchChildren });
  const child = children.find((c) => c.id === studentId);

  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', academicYearId],
    queryFn: () => fetchTerms(academicYearId),
    enabled: !!academicYearId,
  });

  useEffect(() => {
    if (!academicYearId && academicYears.length > 0) {
      setAcademicYearId((academicYears.find((y) => y.isCurrent) || academicYears[0]).id);
    }
  }, [academicYears, academicYearId]);

  useEffect(() => {
    setTermId('');
  }, [academicYearId]);

  useEffect(() => {
    if (!termId && terms.length > 0) {
      setTermId((terms.find((t) => t.isCurrent) || terms[0]).id);
    }
  }, [terms, termId]);

  const enabled = !!studentId && !!termId;
  const { data, isLoading } = useQuery({
    queryKey: ['parent-child-attendance', studentId, termId],
    queryFn: () => fetchChildAttendance(studentId, termId),
    enabled,
  });

  const summary = data?.summary;
  const records = data?.records || EMPTY_ARRAY;
  const attendanceRate = summary?.totalDaysRecorded
    ? Math.round((summary.present / summary.totalDaysRecorded) * 100)
    : null;

  return (
    <div>
      <Link to={`/parent/children/${studentId}`} className="back-link">← Back to {child?.fullName || 'profile'}</Link>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><AttendanceIcon /></span>
        <div className="page-header-text">
          <h2>Attendance — {child?.fullName || ''}</h2>
          <p className="page-subhead">
            {child?.fullName || 'Your child'}&apos;s daily attendance record for the selected term — present,
            absent, or late, day by day.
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

      <div className="fee-amount-scope-row">
        <div className="form-field">
          <label htmlFor="parent-att-year">Academic year</label>
          <select id="parent-att-year" value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)}>
            <option value="" disabled>Select year</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="parent-att-term">Term</label>
          <select id="parent-att-term" value={termId} onChange={(e) => setTermId(e.target.value)} disabled={!academicYearId}>
            <option value="" disabled>Select term</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}{t.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
      </div>

      {!enabled ? (
        <p className="cell-muted">Select a term to view attendance.</p>
      ) : isLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          <div className="dashboard-grid">
            <div className="dashboard-card">
              <span className="dashboard-card-label">Present</span>
              <p className="dashboard-card-main">{summary.present}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Late</span>
              <p className="dashboard-card-main">{summary.late}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Absent</span>
              <p className="dashboard-card-main">{summary.absent}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Attendance rate</span>
              <p className="dashboard-card-main">{attendanceRate === null ? '—' : `${attendanceRate}%`}</p>
              <p className="dashboard-card-meta">{summary.totalDaysRecorded} day(s) recorded</p>
            </div>
          </div>

          <PageCard>
            <PageCard.Body flush>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((record, index) => (
                      <tr key={record.date}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>{formatDate(record.date)}</td>
                        <td>
                          <span className={`attendance-status-badge status-${record.status.toLowerCase()}`}>
                            {STATUS_LABELS[record.status]}
                          </span>
                        </td>
                        <td className="cell-muted">{record.reason || '—'}</td>
                      </tr>
                    ))}
                    {records.length === 0 && (
                      <tr>
                        <td colSpan={4} className="cell-muted">No attendance has been recorded for this term yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </PageCard.Body>
          </PageCard>
        </>
      )}
    </div>
  );
}
