import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList, Cell,
  AreaChart, Area,
} from 'recharts';
import { fetchAttendanceAnalytics } from './api';
import { fetchAcademicYears, fetchTerms, fetchClasses } from '../academic/api';
import { formatDate } from '../../lib/formatDate';
import { useTheme } from '../../store/ThemeContext';
import { CalendarChartIcon, ChevronIcon } from '../../app/AppLayout';

// Same validated categorical/chrome palette as financials/BillAnalyticsPage
// and assessment/ExamAnalyticsPage — one system across every analytics page.
const CATEGORICAL = {
  light: ['#2a78d6', '#1baf7a', '#eda100', '#008300', '#4a3aa7', '#e34948', '#e87ba4', '#eb6834'],
  dark: ['#3987e5', '#199e70', '#c98500', '#008300', '#9085e9', '#e66767', '#d55181', '#d95926'],
};
const CHROME = {
  light: { grid: '#e1e0d9', tick: '#52514e' },
  dark: { grid: '#2c2c2a', tick: '#c3c2b7' },
};

const emptyScope = { academicYearId: '', termId: '', classId: '' };

function ChartTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="chart-tooltip">
      {label && <p className="chart-tooltip-label">{label}</p>}
      {payload.map((entry) => (
        <p key={entry.dataKey || entry.name} className="chart-tooltip-row">
          <span style={{ color: entry.color }}>●</span> {entry.name}: {entry.value}{suffix}
        </p>
      ))}
    </div>
  );
}

// Monday of the calendar week containing this date-only string — parsed as
// a local date, not UTC, same rationale as lib/formatDate.js and the
// backend's identical weekday-bucketing comment in attendance/service.js.
function startOfWeek(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const day = date.getDay();
  date.setDate(date.getDate() + (day === 0 ? -6 : 1 - day));
  return date;
}

function formatWeekLabel(monday) {
  const end = new Date(monday);
  end.setDate(end.getDate() + 6);
  const fmt = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `${fmt(monday)}–${fmt(end)}`;
}

// A single class's daily records for the term, regrouped into calendar
// weeks — computed client-side from the already-fetched dailyTrend rather
// than a new endpoint, same formula as the backend's attendanceRatePercent
// (present over total). Only meaningful once a class filter narrows the term
// down to one class's own register, so "by class" (a single bar, redundant
// for one class) can be swapped for this instead.
function groupDailyByWeek(dailyTrend) {
  const weeks = new Map();
  (dailyTrend || []).forEach((d) => {
    const monday = startOfWeek(d.date);
    const key = monday.toISOString().slice(0, 10);
    const entry = weeks.get(key) || { monday, present: 0, total: 0 };
    entry.present += d.presentCount;
    entry.total += d.totalRecords;
    weeks.set(key, entry);
  });
  return [...weeks.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, w]) => ({
      name: formatWeekLabel(w.monday),
      rate: w.total > 0 ? Math.round((w.present / w.total) * 100) : 0,
    }));
}

export function AttendanceAnalyticsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { theme } = useTheme();
  const categorical = CATEGORICAL[theme] || CATEGORICAL.light;
  const chrome = CHROME[theme] || CHROME.light;

  const [scope, setScope] = useState(emptyScope);

  const { data: academicYears = [] } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: terms = [] } = useQuery({
    queryKey: ['terms', scope.academicYearId],
    queryFn: () => fetchTerms(scope.academicYearId),
    enabled: !!scope.academicYearId,
  });
  const { data: classes = [] } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });

  useEffect(() => {
    if (!scope.academicYearId && academicYears.length > 0) {
      setScope((prev) => ({ ...prev, academicYearId: (academicYears.find((y) => y.isCurrent) || academicYears[0]).id }));
    }
  }, [academicYears, scope.academicYearId]);

  useEffect(() => {
    setScope((prev) => ({ ...prev, termId: '' }));
  }, [scope.academicYearId]);

  useEffect(() => {
    if (!scope.termId && terms.length > 0) {
      setScope((prev) => ({ ...prev, termId: (terms.find((t) => t.isCurrent) || terms[0]).id }));
    }
  }, [terms, scope.termId]);

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['attendance-analytics', scope.academicYearId, scope.termId, scope.classId],
    queryFn: () => fetchAttendanceAnalytics({
      academicYearId: scope.academicYearId, termId: scope.termId, classId: scope.classId || undefined,
    }),
    enabled: !!scope.academicYearId && !!scope.termId,
  });

  const classData = useMemo(() => (analytics?.byClass || []).map((c) => ({
    name: c.levelName ? `${c.name} (${c.levelName})` : c.name, rate: c.attendanceRatePercent,
  })), [analytics]);

  const weeklyData = useMemo(() => groupDailyByWeek(analytics?.dailyTrend), [analytics]);

  const dailyData = useMemo(() => (analytics?.dailyTrend || []).map((d) => ({
    date: formatDate(d.date), rate: d.attendanceRatePercent,
  })), [analytics]);

  const weekdayData = useMemo(() => (analytics?.byWeekday || []).map((w) => ({
    name: w.weekday.slice(0, 3), rate: w.attendanceRatePercent,
  })), [analytics]);

  const trendData = useMemo(() => (analytics?.termTrend || []).map((t) => ({
    name: t.termName, rate: t.attendanceRatePercent,
  })), [analytics]);

  const s = analytics?.summary;
  // "By class" is a single, redundant bar once the view covers only one
  // class — whether that's because a class was explicitly picked above, or
  // the school/scope just happens to only have one. Swap it for the more
  // useful weekly trend in either case.
  const isSingleClassView = (analytics?.byClass || []).length === 1;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><CalendarChartIcon /></span>
        <div className="page-header-text">
          <h2>Attendance analytics</h2>
          <p className="page-subhead">
            Attendance rates for one academic year and term, across every class or narrowed to a single one — trends by
            day, weekday, and class. Use the weekday breakdown to spot patterns like consistently lower Friday
            attendance.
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
          <label htmlFor="att-analytics-year">Academic year</label>
          <select id="att-analytics-year" value={scope.academicYearId} onChange={(e) => setScope({ ...scope, academicYearId: e.target.value })}>
            <option value="" disabled>Select year</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="att-analytics-term">Term</label>
          <select
            id="att-analytics-term"
            value={scope.termId}
            onChange={(e) => setScope({ ...scope, termId: e.target.value })}
            disabled={!scope.academicYearId}
          >
            <option value="" disabled>Select term</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}{t.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="att-analytics-class">Class</label>
          <select id="att-analytics-class" value={scope.classId} onChange={(e) => setScope({ ...scope, classId: e.target.value })}>
            <option value="">All classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.Level ? `${c.name} (${c.Level.name})` : c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {!scope.academicYearId || !scope.termId ? (
        <p className="cell-muted">Select an academic year and term above to see analytics.</p>
      ) : isLoading ? (
        <p>Loading…</p>
      ) : !analytics || analytics.summary.totalRecords === 0 ? (
        <p className="cell-muted">
          {scope.classId ? 'No attendance has been recorded for this class in this year/term yet.' : 'No attendance has been recorded for this year/term yet.'}
        </p>
      ) : (
        <>
          <div className="dashboard-grid">
            <div className="dashboard-card">
              <span className="dashboard-card-label">Attendance rate</span>
              <p className="dashboard-card-main">{s.attendanceRatePercent}%</p>
              <p className="dashboard-card-meta">{s.totalRecords} records</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Present</span>
              <p className="dashboard-card-main">{s.presentCount}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Late</span>
              <p className="dashboard-card-main">{s.lateCount}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Absent</span>
              <p className="dashboard-card-main">{s.absentCount}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Classes covered</span>
              <p className="dashboard-card-main">{s.distinctClasses}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Students covered</span>
              <p className="dashboard-card-main">{s.distinctStudents}</p>
            </div>
          </div>

          <div className="chart-grid">
            {isSingleClassView ? (
              <div className="chart-card chart-card-wide">
                <h3>Attendance rate by week</h3>
                {weeklyData.length === 0 ? <p className="cell-muted">No data.</p> : (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={weeklyData} margin={{
                      left: 8, right: 16, top: 24, bottom: 0,
                    }}
                    >
                      <CartesianGrid vertical={false} stroke={chrome.grid} />
                      <XAxis dataKey="name" tick={{ fill: chrome.tick, fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fill: chrome.tick, fontSize: 12 }} />
                      <Tooltip content={<ChartTooltip suffix="%" />} cursor={{ fill: chrome.grid }} />
                      <Bar dataKey="rate" name="Attendance rate" fill={categorical[3]} radius={[4, 4, 0, 0]}>
                        <LabelList dataKey="rate" position="top" formatter={(v) => `${v}%`} fill={chrome.tick} fontSize={11} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            ) : (
              <div className="chart-card chart-card-wide">
                <h3>Attendance rate by class</h3>
                {classData.length === 0 ? <p className="cell-muted">No data.</p> : (
                  <>
                    <ResponsiveContainer width="100%" height={Math.max(220, classData.length * 36)}>
                      <BarChart data={classData} layout="vertical" margin={{ left: 8, right: 40 }}>
                        <CartesianGrid horizontal={false} stroke={chrome.grid} />
                        <XAxis type="number" domain={[0, 100]} tick={{ fill: chrome.tick, fontSize: 12 }} />
                        <YAxis type="category" dataKey="name" width={140} tick={{ fill: chrome.tick, fontSize: 12 }} />
                        <Tooltip content={<ChartTooltip suffix="%" />} cursor={{ fill: chrome.grid }} />
                        <Bar dataKey="rate" name="Attendance rate" radius={[0, 4, 4, 0]}>
                          {classData.map((entry, i) => (
                            <Cell key={entry.name} fill={categorical[i % categorical.length]} />
                          ))}
                          <LabelList dataKey="rate" position="right" formatter={(v) => `${v}%`} fill={chrome.tick} fontSize={11} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                    <table className="chart-data-table">
                      <thead>
                        <tr><th>Class</th><th>Students</th><th>Present</th><th>Late</th><th>Absent</th><th>Rate</th></tr>
                      </thead>
                      <tbody>
                        {(analytics.byClass || []).map((c) => (
                          <tr key={c.classId}>
                            <td>{c.name}{c.levelName ? ` (${c.levelName})` : ''}</td>
                            <td>{c.studentCount}</td>
                            <td>{c.presentCount}</td>
                            <td>{c.lateCount}</td>
                            <td>{c.absentCount}</td>
                            <td>{c.attendanceRatePercent}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}
              </div>
            )}

            <div className="chart-card chart-card-wide">
              <h3>Attendance rate by day</h3>
              {dailyData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={dailyData} margin={{ left: 8, right: 16, top: 8 }}>
                    <defs>
                      <linearGradient id="attendanceDailyFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={categorical[1]} stopOpacity={0.35} />
                        <stop offset="100%" stopColor={categorical[1]} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis dataKey="date" tick={{ fill: chrome.tick, fontSize: 10 }} interval="preserveStartEnd" />
                    <YAxis domain={[0, 100]} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip suffix="%" />} />
                    <Area
                      type="monotone"
                      dataKey="rate"
                      name="Attendance rate"
                      stroke={categorical[1]}
                      strokeWidth={2}
                      fill="url(#attendanceDailyFill)"
                      dot={{ r: 2, fill: categorical[1] }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>Attendance rate by weekday</h3>
              {weekdayData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={weekdayData} margin={{
                    left: 8, right: 16, top: 24, bottom: 0,
                  }}
                  >
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis dataKey="name" tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip suffix="%" />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="rate" name="Attendance rate" fill={categorical[2]} radius={[4, 4, 0, 0]}>
                      <LabelList dataKey="rate" position="top" formatter={(v) => `${v}%`} fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>Attendance rate trend across the year</h3>
              {trendData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={trendData} margin={{ left: 8, right: 16, top: 8 }}>
                    <defs>
                      <linearGradient id="attendanceTermTrendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={categorical[0]} stopOpacity={0.35} />
                        <stop offset="100%" stopColor={categorical[0]} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis dataKey="name" tick={{ fill: chrome.tick, fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip suffix="%" />} />
                    <Area
                      type="monotone"
                      dataKey="rate"
                      name="Attendance rate"
                      stroke={categorical[0]}
                      strokeWidth={2}
                      fill="url(#attendanceTermTrendFill)"
                      dot={{ r: 3, fill: categorical[0] }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
