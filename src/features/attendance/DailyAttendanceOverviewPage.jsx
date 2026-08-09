import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchDailyOverview } from './api';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, EyeIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];

const STATUS_LABELS = {
  NOT_MARKED: 'Not marked',
  PARTIAL: 'Partially marked',
  COMPLETE: 'Marked',
};
const STATUS_BADGE_CLASS = {
  NOT_MARKED: 'badge-status-open',
  PARTIAL: 'badge-severity-major',
  COMPLETE: 'badge-status-resolved',
};

function today() {
  return new Date().toISOString().slice(0, 10);
}

// Headteacher/admin daily view: one row per class — its teacher, present
// count, and absent count for one day — plus a school-wide total. A summary
// by design, not a per-student roster; AttendanceRegisterPage/
// AttendanceReportPage already cover the per-student drill-down.
export function DailyAttendanceOverviewPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [date, setDate] = useState(today());
  const [levelId, setLevelId] = useState('all');
  const [classId, setClassId] = useState('all');

  const { data: overview, isLoading, error } = useQuery({
    queryKey: ['attendance-daily-overview', date],
    queryFn: () => fetchDailyOverview({ date }),
    enabled: !!date,
    retry: false,
  });

  const classes = overview?.classes || EMPTY_ARRAY;

  // Level/class options are derived from this same day's overview rather
  // than a separate fetchLevels/fetchClasses call — getDailyOverview already
  // returns every class in the school regardless of attendance, so it's a
  // complete set to filter against.
  const levelOptions = useMemo(() => {
    const byId = new Map();
    classes.forEach((c) => { if (c.levelId && !byId.has(c.levelId)) byId.set(c.levelId, c.levelName); });
    return [...byId.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [classes]);

  const classFilterOptions = levelId === 'all' ? classes : classes.filter((c) => c.levelId === levelId);
  const hasActiveFilters = levelId !== 'all' || classId !== 'all';

  const filteredClasses = useMemo(() => classes.filter((c) => (
    (levelId === 'all' || c.levelId === levelId) && (classId === 'all' || c.classId === classId)
  )), [classes, levelId, classId]);

  // Recomputed from whichever classes are currently in view — the
  // school-wide total by default, or the filtered slice's total once a
  // level/class filter narrows the list, so the stat tiles always describe
  // what's actually shown below them.
  const totals = useMemo(() => {
    const totalStudents = filteredClasses.reduce((sum, c) => sum + c.totalStudents, 0);
    const totalPresent = filteredClasses.reduce((sum, c) => sum + c.present, 0);
    const totalLate = filteredClasses.reduce((sum, c) => sum + c.late, 0);
    const totalAbsent = filteredClasses.reduce((sum, c) => sum + c.absent, 0);
    return {
      totalClasses: filteredClasses.length,
      classesMarked: filteredClasses.filter((c) => c.status !== 'NOT_MARKED').length,
      totalPresent,
      totalLate,
      totalAbsent,
      totalUnmarked: totalStudents - totalPresent - totalLate - totalAbsent,
      attendanceRatePercent: totalStudents > 0 ? Math.round((totalPresent / totalStudents) * 100) : 0,
    };
  }, [filteredClasses]);

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><EyeIcon /></span>
        <div className="page-header-text">
          <h2>Daily Attendance Overview</h2>
          <p className="page-subhead">
            Every class&apos;s register status for one day, its present/absent list, and the school-wide total. Narrow
            to a level or class to see just its own totals instead of the whole school&apos;s.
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
              <label htmlFor="daily-overview-date">Date</label>
              <DatePicker
                id="daily-overview-date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                max={today()}
              />
            </div>
            <div className="form-field">
              <label htmlFor="daily-overview-level">Level</label>
              <select
                id="daily-overview-level"
                value={levelId}
                onChange={(e) => { setLevelId(e.target.value); setClassId('all'); }}
              >
                <option value="all">All levels</option>
                {levelOptions.map((level) => (
                  <option key={level.id} value={level.id}>{level.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="daily-overview-class">Class</label>
              <select id="daily-overview-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="all">All classes</option>
                {classFilterOptions.map((klass) => (
                  <option key={klass.classId} value={klass.classId}>{klass.className}</option>
                ))}
              </select>
            </div>
            {hasActiveFilters && (
              <button type="button" onClick={() => { setLevelId('all'); setClassId('all'); }}>
                Clear filters
              </button>
            )}
          </div>
        </PageCard.Header>

        <PageCard.Body>
          {error ? (
            <p className="cell-muted">{getErrorMessage(error, 'Could not load attendance for this day.')}</p>
          ) : isLoading ? (
            <p>Loading…</p>
          ) : (
            <>
              <p className="cell-muted">
                {overview?.termName} · {filteredClasses.length} class{filteredClasses.length === 1 ? '' : 'es'}
                {filteredClasses.length !== classes.length ? ` of ${classes.length}` : ''}
              </p>
              <div className="report-summary-grid">
                <div className="report-stat">
                  <span className="report-stat-label">Classes marked</span>
                  <span className="report-stat-value">{totals.classesMarked} / {totals.totalClasses}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Total present</span>
                  <span className="report-stat-value">{totals.totalPresent}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Total late</span>
                  <span className="report-stat-value">{totals.totalLate}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Total absent</span>
                  <span className="report-stat-value">{totals.totalAbsent}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Not yet marked</span>
                  <span className="report-stat-value">{totals.totalUnmarked}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">School attendance rate</span>
                  <span className="report-stat-value">{totals.attendanceRatePercent}%</span>
                </div>
              </div>

              {classes.length === 0 ? (
                <p className="cell-muted">No classes have been set up yet.</p>
              ) : filteredClasses.length === 0 ? (
                <p className="cell-muted">No classes match this filter.</p>
              ) : (
                <div className="table-scroll">
                  <table className="table-bordered-grid">
                    <thead>
                      <tr>
                        <th>Class</th>
                        <th>Teacher</th>
                        <th>Contact</th>
                        <th>Marked by</th>
                        <th>Status</th>
                        <th className="cell-amount">Present</th>
                        <th className="cell-amount">Late</th>
                        <th className="cell-amount">Absent</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredClasses.map((klass) => (
                        <tr key={klass.classId}>
                          <td>
                            {klass.className} <span className="cell-muted">({klass.levelName || 'No level'})</span>
                          </td>
                          <td>
                            {klass.classTeachers.length > 0 ? (
                              klass.classTeachers.map((teacher, index) => (
                                <div key={index}>{teacher.fullName}</div>
                              ))
                            ) : (
                              <span className="cell-muted">No class teacher assigned</span>
                            )}
                          </td>
                          <td className="cell-muted">
                            {klass.classTeachers.length > 0 ? (
                              klass.classTeachers.map((teacher, index) => (
                                <div key={index}>
                                  {teacher.phone || '—'}
                                </div>
                              ))
                            ) : '—'}
                          </td>
                          <td className="cell-muted">
                            {klass.markedByNames.length > 0 ? klass.markedByNames.join(', ') : '—'}
                          </td>
                          <td>
                            <span className={`badge ${STATUS_BADGE_CLASS[klass.status]}`}>{STATUS_LABELS[klass.status]}</span>
                          </td>
                          <td className="cell-amount">{klass.status === 'NOT_MARKED' ? '—' : klass.present}</td>
                          <td className="cell-amount">{klass.status === 'NOT_MARKED' ? '—' : klass.late}</td>
                          <td className="cell-amount">{klass.status === 'NOT_MARKED' ? '—' : klass.absent}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
