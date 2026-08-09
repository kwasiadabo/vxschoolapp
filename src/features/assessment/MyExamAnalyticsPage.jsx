import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList, Cell,
  AreaChart, Area,
} from 'recharts';
import { fetchMyExamAnalytics } from './api';
import { fetchAcademicYears, fetchTerms } from '../academic/api';
import { useTheme } from '../../store/ThemeContext';
import { ChevronIcon, UserChartIcon } from '../../app/AppLayout';

// Same validated categorical/chrome palette as every other analytics page —
// one system across the app, not a new one per page.
const CATEGORICAL = {
  light: ['#2a78d6', '#1baf7a', '#eda100', '#008300', '#4a3aa7', '#e34948', '#e87ba4', '#eb6834'],
  dark: ['#3987e5', '#199e70', '#c98500', '#008300', '#9085e9', '#e66767', '#d55181', '#d95926'],
};
const CHROME = {
  light: { grid: '#e1e0d9', tick: '#52514e' },
  dark: { grid: '#2c2c2a', tick: '#c3c2b7' },
};

const emptyScope = { academicYearId: '', termId: '' };

function round1(n) {
  return Math.round((n || 0) * 10) / 10;
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="chart-tooltip">
      {label && <p className="chart-tooltip-label">{label}</p>}
      {payload.map((entry) => (
        <p key={entry.dataKey || entry.name} className="chart-tooltip-row">
          <span style={{ color: entry.color }}>●</span> {entry.name}: {entry.value}
        </p>
      ))}
    </div>
  );
}

// Same shape as ExamAnalyticsPage.jsx (the SCHOOL_ADMIN/HEAD_TEACHER
// whole-school version) but pre-scoped server-side to just the class+subject
// pairs the caller is assigned to teach — see assessment/service.js#getMyExamAnalytics.
export function MyExamAnalyticsPage() {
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

  const { data: analytics, isLoading, isError, error } = useQuery({
    queryKey: ['my-exam-analytics', scope.academicYearId, scope.termId],
    queryFn: () => fetchMyExamAnalytics({ academicYearId: scope.academicYearId, termId: scope.termId }),
    enabled: !!scope.academicYearId && !!scope.termId,
  });

  const classData = useMemo(() => (analytics?.byClass || []).map((c) => ({
    name: c.levelName ? `${c.name} (${c.levelName})` : c.name, average: c.averageScore,
  })), [analytics]);

  const subjectData = useMemo(() => (analytics?.bySubject || []).map((s) => ({
    name: s.name, average: s.averageScore,
  })), [analytics]);

  const gradeData = useMemo(() => (analytics?.gradeDistribution || []).map((g) => ({
    name: g.grade, count: g.count,
  })), [analytics]);

  const distributionData = useMemo(() => (analytics?.scoreDistribution || []).map((d) => ({
    range: `${d.rangeStart}–${d.rangeEnd}`, count: d.count,
  })), [analytics]);

  const trendData = useMemo(() => (analytics?.termTrend || []).map((t) => ({
    name: t.termName, average: t.averageScore, passRate: t.passRate,
  })), [analytics]);

  const s = analytics?.summary;

  // Distinct subjects/classes among the caller's own SubjectTeacher pairs,
  // shown as context above the charts (the pairs themselves may span more
  // classes than the byClass breakdown once scores exist for all of them).
  const assignmentSummary = useMemo(() => {
    const assignments = analytics?.assignments || [];
    const subjects = new Set(assignments.map((a) => a.subjectName));
    const classes = new Set(assignments.map((a) => a.className));
    return { subjects: [...subjects], classes: [...classes] };
  }, [analytics]);

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><UserChartIcon /></span>
        <div className="page-header-text">
          <h2>My Exam Analytics</h2>
          <p className="page-subhead">
            Performance across the classes and subjects you teach — averages, pass rates, and trends. See your average
            score by class and by subject, plus grade distribution, score distribution, and the trend across the year.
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
          <label htmlFor="my-exam-analytics-year">Academic year</label>
          <select id="my-exam-analytics-year" value={scope.academicYearId} onChange={(e) => setScope({ ...scope, academicYearId: e.target.value })}>
            <option value="" disabled>Select year</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="my-exam-analytics-term">Term</label>
          <select
            id="my-exam-analytics-term"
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
      </div>

      {!scope.academicYearId || !scope.termId ? (
        <p className="cell-muted">Select an academic year and term above to see your analytics.</p>
      ) : isLoading ? (
        <p>Loading…</p>
      ) : isError ? (
        <p className="form-error">{error?.response?.data?.error || 'Failed to load exam analytics.'}</p>
      ) : analytics?.noAssignments ? (
        <p className="cell-muted">You aren&apos;t currently assigned to teach any class/subject.</p>
      ) : !analytics || s.totalConfirmedScores === 0 ? (
        <p className="cell-muted">No confirmed exam scores for your classes/subjects this term yet.</p>
      ) : (
        <>
          <p className="cell-muted">
            Your subject{assignmentSummary.subjects.length === 1 ? '' : 's'}: {assignmentSummary.subjects.join(', ')}
            {' — '}
            class{assignmentSummary.classes.length === 1 ? '' : 'es'}: {assignmentSummary.classes.join(', ')}
          </p>

          <div className="dashboard-grid">
            <div className="dashboard-card">
              <span className="dashboard-card-label">Average score</span>
              <p className="dashboard-card-main">{s.averageScore}</p>
              <p className="dashboard-card-meta">{s.totalConfirmedScores} confirmed scores</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Pass rate</span>
              <p className="dashboard-card-main">{s.passRate}%</p>
              <p className="dashboard-card-meta">{s.passCount} passed (≥ {s.passMark})</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Classes covered</span>
              <p className="dashboard-card-main">{s.distinctClasses}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Subjects covered</span>
              <p className="dashboard-card-main">{s.distinctSubjects}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Students assessed</span>
              <p className="dashboard-card-main">{s.distinctStudents}</p>
            </div>
          </div>

          <div className="chart-grid">
            <div className="chart-card chart-card-wide">
              <h3>Average score by class</h3>
              {classData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <>
                  <ResponsiveContainer width="100%" height={Math.max(160, classData.length * 42)}>
                    <BarChart data={classData} layout="vertical" margin={{ left: 8, right: 40 }}>
                      <CartesianGrid horizontal={false} stroke={chrome.grid} />
                      <XAxis type="number" domain={[0, 100]} tick={{ fill: chrome.tick, fontSize: 12 }} />
                      <YAxis type="category" dataKey="name" width={140} tick={{ fill: chrome.tick, fontSize: 12 }} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                      <Bar dataKey="average" name="Average" radius={[0, 4, 4, 0]}>
                        {classData.map((entry, i) => (
                          <Cell key={entry.name} fill={categorical[i % categorical.length]} />
                        ))}
                        <LabelList dataKey="average" position="right" fill={chrome.tick} fontSize={11} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <table className="chart-data-table">
                    <thead>
                      <tr><th>Class</th><th>Students</th><th>Subjects</th><th>Scores</th><th>Average</th><th>Pass rate</th></tr>
                    </thead>
                    <tbody>
                      {(analytics.byClass || []).map((c) => (
                        <tr key={c.classId}>
                          <td>{c.name}{c.levelName ? ` (${c.levelName})` : ''}</td>
                          <td>{c.studentCount}</td>
                          <td>{c.subjectCount}</td>
                          <td>{c.count}</td>
                          <td>{c.averageScore}</td>
                          <td>{c.passRate}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>

            <div className="chart-card">
              <h3>Average score by subject</h3>
              {subjectData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <>
                  <ResponsiveContainer width="100%" height={Math.max(160, subjectData.length * 40)}>
                    <BarChart data={subjectData} layout="vertical" margin={{ left: 8, right: 40 }}>
                      <CartesianGrid horizontal={false} stroke={chrome.grid} />
                      <XAxis type="number" domain={[0, 100]} tick={{ fill: chrome.tick, fontSize: 12 }} />
                      <YAxis type="category" dataKey="name" width={110} tick={{ fill: chrome.tick, fontSize: 12 }} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                      <Bar dataKey="average" name="Average" fill={categorical[1]} radius={[0, 4, 4, 0]}>
                        <LabelList dataKey="average" position="right" fill={chrome.tick} fontSize={11} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <table className="chart-data-table">
                    <thead><tr><th>Subject</th><th>Scores</th><th>Average</th><th>Pass rate</th><th>Range</th></tr></thead>
                    <tbody>
                      {(analytics.bySubject || []).map((sub) => (
                        <tr key={sub.subjectId}>
                          <td>{sub.name}</td>
                          <td>{sub.count}</td>
                          <td>{sub.averageScore}</td>
                          <td>{sub.passRate}%</td>
                          <td>{sub.lowest}–{sub.highest}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>

            <div className="chart-card">
              <h3>Grade distribution</h3>
              {gradeData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={gradeData} margin={{
                    left: 8, right: 16, top: 24, bottom: 0,
                  }}
                  >
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis dataKey="name" tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <YAxis tick={{ fill: chrome.tick, fontSize: 12 }} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="count" name="Students" fill={categorical[2]} radius={[4, 4, 0, 0]}>
                      <LabelList dataKey="count" position="top" fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>Score distribution</h3>
              {distributionData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={distributionData} margin={{
                    left: 8, right: 16, top: 24, bottom: 0,
                  }}
                  >
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis dataKey="range" tick={{ fill: chrome.tick, fontSize: 11 }} />
                    <YAxis tick={{ fill: chrome.tick, fontSize: 12 }} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="count" name="Scores" fill={categorical[0]} radius={[4, 4, 0, 0]}>
                      <LabelList dataKey="count" position="top" fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>Average score trend across the year</h3>
              {trendData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={trendData} margin={{ left: 8, right: 16, top: 8 }}>
                    <defs>
                      <linearGradient id="myExamTrendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={categorical[0]} stopOpacity={0.35} />
                        <stop offset="100%" stopColor={categorical[0]} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis dataKey="name" tick={{ fill: chrome.tick, fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="average"
                      name="Average score"
                      stroke={categorical[0]}
                      strokeWidth={2}
                      fill="url(#myExamTrendFill)"
                      dot={{ r: 3, fill: categorical[0] }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>Top performers</h3>
              {(analytics.topPerformers || []).length === 0 ? (
                <p className="cell-muted">No data.</p>
              ) : (
                <table className="chart-data-table">
                  <thead><tr><th>Student</th><th>Class</th><th>Average</th></tr></thead>
                  <tbody>
                    {analytics.topPerformers.map((p) => (
                      <tr key={p.studentId}>
                        <td>{p.studentName}</td>
                        <td>{p.classLabel || '—'}</td>
                        <td>{round1(p.averageScore)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
