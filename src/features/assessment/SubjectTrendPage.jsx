import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts';
import {
  fetchMyAssignments, fetchExamGrid, fetchStudentSubjectTrend,
} from './api';
import { fetchAcademicYears, fetchTerms, fetchClasses } from '../academic/api';
import { fetchSubjects } from '../subjects/api';
import { useTheme } from '../../store/ThemeContext';
import { ChevronIcon, TrendUpIcon } from '../../app/AppLayout';

// Same validated categorical/chrome palette as ExamAnalyticsPage — one
// system across every analytics page, not a separate palette per feature.
const CATEGORICAL = {
  light: ['#2a78d6', '#1baf7a', '#eda100', '#008300', '#4a3aa7', '#e34948', '#e87ba4', '#eb6834'],
  dark: ['#3987e5', '#199e70', '#c98500', '#008300', '#9085e9', '#e66767', '#d55181', '#d95926'],
};
const CHROME = {
  light: { grid: '#e1e0d9', tick: '#52514e' },
  dark: { grid: '#2c2c2a', tick: '#c3c2b7' },
};

const TREND_LABELS = {
  IMPROVING: { label: 'Improving', className: 'badge-status-active' },
  DECLINING: { label: 'Declining', className: 'badge-status-withdrawn' },
  STABLE: { label: 'Stable', className: '' },
  INSUFFICIENT_DATA: { label: 'Not enough data yet', className: '' },
};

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

export function SubjectTrendPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { theme } = useTheme();
  const categorical = CATEGORICAL[theme] || CATEGORICAL.light;
  const chrome = CHROME[theme] || CHROME.light;

  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [academicYearId, setAcademicYearId] = useState('');
  const [termId, setTermId] = useState('');
  const [studentId, setStudentId] = useState('');

  const { data: myAssignments } = useQuery({ queryKey: ['my-assignments'], queryFn: fetchMyAssignments });
  const unrestricted = !!myAssignments?.unrestricted;

  const { data: allClasses = [] } = useQuery({
    queryKey: ['classes'], queryFn: () => fetchClasses(), enabled: unrestricted,
  });
  const { data: allSubjects = [] } = useQuery({
    queryKey: ['subjects'], queryFn: fetchSubjects, enabled: unrestricted,
  });

  const assignments = useMemo(() => myAssignments?.assignments || [], [myAssignments]);
  const classOptions = useMemo(() => {
    if (unrestricted) return allClasses.map((c) => ({ id: c.id, name: c.name }));
    const seen = new Map();
    assignments.forEach((a) => seen.set(a.classId, a.className));
    return [...seen.entries()].map(([id, name]) => ({ id, name }));
  }, [unrestricted, allClasses, assignments]);

  const subjectOptions = useMemo(() => {
    if (unrestricted) return allSubjects.map((s) => ({ id: s.id, name: s.name }));
    const seen = new Map();
    assignments.filter((a) => a.classId === classId).forEach((a) => seen.set(a.subjectId, a.subjectName));
    return [...seen.entries()].map(([id, name]) => ({ id, name }));
  }, [unrestricted, allSubjects, assignments, classId]);

  useEffect(() => {
    setSubjectId('');
  }, [classId]);

  const { data: academicYears = [] } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: terms = [] } = useQuery({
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
    if (!termId && terms.length > 0) {
      setTermId((terms.find((t) => t.isCurrent) || terms[0]).id);
    }
  }, [terms, termId]);

  const rosterEnabled = !!classId && !!subjectId && !!termId;
  const { data: examGrid, isLoading: rosterLoading } = useQuery({
    queryKey: ['exam-grid', classId, subjectId, termId],
    queryFn: () => fetchExamGrid({ classId, subjectId, termId }),
    enabled: rosterEnabled,
  });
  const students = examGrid?.students || [];

  useEffect(() => {
    setStudentId('');
  }, [classId, subjectId]);

  const trendEnabled = !!studentId && !!subjectId && !!classId;
  const { data: trend, isLoading: trendLoading } = useQuery({
    queryKey: ['student-subject-trend', studentId, subjectId, classId],
    queryFn: () => fetchStudentSubjectTrend({ studentId, subjectId, classId }),
    enabled: trendEnabled,
  });

  const chartData = useMemo(() => (trend?.history || []).map((h) => ({
    name: h.label, score: h.totalScore,
  })), [trend]);

  const s = trend?.summary;
  const trendInfo = s ? TREND_LABELS[s.trendDirection] : null;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><TrendUpIcon /></span>
        <div className="page-header-text">
          <h2>Subject Trend Analysis</h2>
          <p className="page-subhead">
            See a student&apos;s confirmed exam scores in one subject across every term on record, to spot whether
            they&apos;re improving or declining. Pick the student and subject below; the chart plots one point per term,
            oldest first.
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
          <label htmlFor="trend-class">Class</label>
          <select id="trend-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="" disabled>Select class</option>
            {classOptions.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="trend-subject">Subject</label>
          <select id="trend-subject" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} disabled={!classId}>
            <option value="" disabled>Select subject</option>
            {subjectOptions.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="trend-year">Academic year</label>
          <select id="trend-year" value={academicYearId} onChange={(e) => { setAcademicYearId(e.target.value); setTermId(''); }}>
            <option value="" disabled>Select year</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="trend-term">Term</label>
          <select id="trend-term" value={termId} onChange={(e) => setTermId(e.target.value)} disabled={!academicYearId}>
            <option value="" disabled>Select term</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}{t.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="trend-student">Student</label>
          <select
            id="trend-student"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            disabled={!rosterEnabled || rosterLoading}
          >
            <option value="" disabled>{rosterLoading ? 'Loading…' : 'Select student'}</option>
            {students.map((st) => (
              <option key={st.id} value={st.id}>{st.fullName} · {st.studentNumber}</option>
            ))}
          </select>
        </div>
      </div>

      {!trendEnabled ? (
        <p className="cell-muted">Select a class, subject, and student above to see their trend.</p>
      ) : trendLoading ? (
        <p>Loading…</p>
      ) : !trend || trend.history.length === 0 ? (
        <p className="cell-muted">No confirmed exam scores on record for this student in this subject yet.</p>
      ) : (
        <>
          <div className="dashboard-grid">
            <div className="dashboard-card">
              <span className="dashboard-card-label">Average score</span>
              <p className="dashboard-card-main">{s.averageScore}</p>
              <p className="dashboard-card-meta">{s.count} confirmed score{s.count === 1 ? '' : 's'}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Latest score</span>
              <p className="dashboard-card-main">{s.latest}</p>
              <p className="dashboard-card-meta">Range {s.lowest}–{s.highest}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Change since first record</span>
              <p className="dashboard-card-main">{s.change === null ? '—' : `${s.change > 0 ? '+' : ''}${s.change}`}</p>
              <p className="dashboard-card-meta">{s.first} → {s.latest}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Trend</span>
              <p className="dashboard-card-main">
                {trendInfo && <span className={`badge ${trendInfo.className}`}>{trendInfo.label}</span>}
              </p>
            </div>
          </div>

          <div className="chart-grid">
            <div className="chart-card chart-card-wide">
              <h3>{trend.student.fullName} · {trend.subject.name} score history</h3>
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={chartData} margin={{ left: 8, right: 16, top: 8 }}>
                  <defs>
                    <linearGradient id="subjectTrendFill" x1="0" y1="0" x2="0" y2="1">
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
                    dataKey="score"
                    name="Score"
                    stroke={categorical[0]}
                    strokeWidth={2}
                    fill="url(#subjectTrendFill)"
                    dot={{ r: 3, fill: categorical[0] }}
                  />
                </AreaChart>
              </ResponsiveContainer>
              <table className="chart-data-table">
                <thead>
                  <tr><th>Term</th><th>Class</th><th>Score</th><th>Grade</th></tr>
                </thead>
                <tbody>
                  {trend.history.map((h) => (
                    <tr key={h.termId}>
                      <td>{h.label}</td>
                      <td>{h.classLabel || '—'}</td>
                      <td>{h.totalScore}</td>
                      <td>{h.grade || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
