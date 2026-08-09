import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList, Cell,
  AreaChart, Area,
} from 'recharts';
import { fetchExamAnalytics } from './api';
import { fetchAcademicYears, fetchTerms, fetchClasses } from '../academic/api';
import { useTheme } from '../../store/ThemeContext';
import { AnalyticsIcon, ChevronIcon } from '../../app/AppLayout';

// Same validated categorical/chrome palette as financials/BillAnalyticsPage
// and PaymentAnalyticsPage — one system across every analytics page, not a
// separate palette per feature.
const CATEGORICAL = {
  light: ['#2a78d6', '#1baf7a', '#eda100', '#008300', '#4a3aa7', '#e34948', '#e87ba4', '#eb6834'],
  dark: ['#3987e5', '#199e70', '#c98500', '#008300', '#9085e9', '#e66767', '#d55181', '#d95926'],
};
const CHROME = {
  light: { grid: '#e1e0d9', tick: '#52514e' },
  dark: { grid: '#2c2c2a', tick: '#c3c2b7' },
};

const emptyScope = { academicYearId: '', termId: '', classId: '' };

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

export function ExamAnalyticsPage() {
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
    queryKey: ['exam-analytics', scope.academicYearId, scope.termId, scope.classId],
    queryFn: () => fetchExamAnalytics({
      academicYearId: scope.academicYearId, termId: scope.termId, classId: scope.classId || undefined,
    }),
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

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><AnalyticsIcon /></span>
        <div className="page-header-text">
          <h2>Exam analytics</h2>
          <p className="page-subhead">
            Performance for one academic year and term — averages, pass rates, and trends. Optionally narrow to one
            class to see its average score by subject, grade distribution, score distribution, and trend across the
            year.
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
          <label htmlFor="exam-analytics-year">Academic year</label>
          <select id="exam-analytics-year" value={scope.academicYearId} onChange={(e) => setScope({ ...scope, academicYearId: e.target.value })}>
            <option value="" disabled>Select year</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="exam-analytics-term">Term</label>
          <select
            id="exam-analytics-term"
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
          <label htmlFor="exam-analytics-class">Class</label>
          <select
            id="exam-analytics-class"
            value={scope.classId}
            onChange={(e) => setScope({ ...scope, classId: e.target.value })}
          >
            <option value="">All classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {!scope.academicYearId || !scope.termId ? (
        <p className="cell-muted">Select an academic year and term above to see analytics.</p>
      ) : isLoading ? (
        <p>Loading…</p>
      ) : !analytics || analytics.summary.totalConfirmedScores === 0 ? (
        <p className="cell-muted">No confirmed exam scores for this year/term yet.</p>
      ) : (
        <>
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
              {/* With one class selected, "by class" would only ever plot a
                  single bar — swap that slot to a subject breakdown instead,
                  which is what's actually useful once the class is fixed. */}
              <h3>{scope.classId ? 'Average score by subject' : 'Average score by class'}</h3>
              {scope.classId ? (
                subjectData.length === 0 ? <p className="cell-muted">No data.</p> : (
                  <>
                    <ResponsiveContainer width="100%" height={Math.max(220, subjectData.length * 36)}>
                      <BarChart data={subjectData} layout="vertical" margin={{ left: 8, right: 40 }}>
                        <CartesianGrid horizontal={false} stroke={chrome.grid} />
                        <XAxis type="number" domain={[0, 100]} tick={{ fill: chrome.tick, fontSize: 12 }} />
                        <YAxis type="category" dataKey="name" width={140} tick={{ fill: chrome.tick, fontSize: 12 }} />
                        <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                        <Bar dataKey="average" name="Average" radius={[0, 4, 4, 0]}>
                          {subjectData.map((entry, i) => (
                            <Cell key={entry.name} fill={categorical[i % categorical.length]} />
                          ))}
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
                )
              ) : (
                classData.length === 0 ? <p className="cell-muted">No data.</p> : (
                  <>
                    <ResponsiveContainer width="100%" height={Math.max(220, classData.length * 36)}>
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
                )
              )}
            </div>

            {!scope.classId && (
              <div className="chart-card">
                <h3>Average score by subject</h3>
                {subjectData.length === 0 ? <p className="cell-muted">No data.</p> : (
                  <>
                    <ResponsiveContainer width="100%" height={Math.max(220, subjectData.length * 34)}>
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
            )}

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
                      <linearGradient id="examTrendFill" x1="0" y1="0" x2="0" y2="1">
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
                      fill="url(#examTrendFill)"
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
