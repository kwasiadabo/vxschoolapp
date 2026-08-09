import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList, Cell, AreaChart, Area,
} from 'recharts';
import { fetchHealthAnalytics } from './api';
import { OUTCOME_LABELS } from './constants';
import { DatePicker } from '../../components/DatePicker';
import { formatDate } from '../../lib/formatDate';
import { useTheme } from '../../store/ThemeContext';
import { ChevronIcon, PieChartIcon } from '../../app/AppLayout';

const CATEGORICAL = {
  light: ['#2a78d6', '#1baf7a', '#eda100', '#008300', '#4a3aa7', '#e34948', '#e87ba4', '#eb6834'],
  dark: ['#3987e5', '#199e70', '#c98500', '#008300', '#9085e9', '#e66767', '#d55181', '#d95926'],
};
const CHROME = {
  light: { grid: '#e1e0d9', tick: '#52514e' },
  dark: { grid: '#2c2c2a', tick: '#c3c2b7' },
};

const emptyScope = { from: '', to: '' };

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="chart-tooltip">
      {label && <p className="chart-tooltip-label">{label}</p>}
      {payload.map((entry) => (
        <p key={entry.dataKey || entry.name} className="chart-tooltip-row">
          <span style={{ color: entry.color }}>●</span> {entry.name}: {entry.value.toLocaleString()}
        </p>
      ))}
    </div>
  );
}

export function HealthAnalyticsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { theme } = useTheme();
  const categorical = CATEGORICAL[theme] || CATEGORICAL.light;
  const chrome = CHROME[theme] || CHROME.light;

  const [scope, setScope] = useState(emptyScope);

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['health-analytics', scope],
    queryFn: () => fetchHealthAnalytics(scope),
  });

  const outcomeData = useMemo(() => (analytics?.sickBay.byOutcome || []).map((o) => ({
    name: OUTCOME_LABELS[o.outcome] || o.outcome, count: o.count,
  })), [analytics]);

  const sickBayTrendData = useMemo(() => {
    let cumulative = 0;
    return (analytics?.sickBay.trend || []).map((t) => {
      cumulative += t.count;
      return { date: formatDate(t.date), count: cumulative };
    });
  }, [analytics]);

  const topSickBayStudents = useMemo(() => (analytics?.sickBay.topStudents || []).map((s) => ({
    name: s.name || 'Unknown', count: s.count,
  })), [analytics]);

  const medicationData = useMemo(() => (analytics?.medication.byMedicationName || []).map((m) => ({
    name: m.medicationName, count: m.count,
  })), [analytics]);

  const vaccineData = useMemo(() => (analytics?.immunization.byVaccine || []).map((v) => ({
    name: v.vaccine, count: v.count,
  })), [analytics]);

  const hasAnyData = analytics && (
    analytics.sickBay.totalVisits > 0 || analytics.medication.totalLogs > 0 || analytics.immunization.totalRecords > 0
  );

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><PieChartIcon /></span>
        <div className="page-header-text">
          <h2>Health analytics</h2>
          <p className="page-subhead">
            Sick bay, medication, and immunization trends across the school. Choose a date range below to see whether
            visits are trending up or down over that period.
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
          <label htmlFor="health-analytics-from">From</label>
          <DatePicker id="health-analytics-from" value={scope.from} onChange={(e) => setScope({ ...scope, from: e.target.value })} />
        </div>
        <div className="form-field">
          <label htmlFor="health-analytics-to">To</label>
          <DatePicker id="health-analytics-to" value={scope.to} onChange={(e) => setScope({ ...scope, to: e.target.value })} />
        </div>
        {(scope.from || scope.to) && (
          <button type="button" onClick={() => setScope(emptyScope)}>Clear range</button>
        )}
      </div>

      {isLoading ? <p>Loading…</p> : !hasAnyData ? (
        <p className="cell-muted">No health records {(scope.from || scope.to) ? 'in this date range' : 'yet'}.</p>
      ) : (
        <>
          <div className="dashboard-grid">
            <div className="dashboard-card">
              <span className="dashboard-card-label">Sick bay visits</span>
              <p className="dashboard-card-main">{analytics.sickBay.totalVisits}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Medication doses given</span>
              <p className="dashboard-card-main">{analytics.medication.totalLogs}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Immunization records</span>
              <p className="dashboard-card-main">{analytics.immunization.totalRecords}</p>
              <p className="dashboard-card-meta">{analytics.immunization.studentsImmunizedCount} student(s)</p>
            </div>
          </div>

          <div className="chart-grid">
            <div className="chart-card">
              <h3>Sick bay outcomes</h3>
              {outcomeData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={Math.max(200, outcomeData.length * 42)}>
                  <BarChart data={outcomeData} layout="vertical" margin={{ left: 8, right: 40 }}>
                    <CartesianGrid horizontal={false} stroke={chrome.grid} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <YAxis type="category" dataKey="name" width={140} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="count" name="Visits" radius={[0, 4, 4, 0]}>
                      {outcomeData.map((entry, i) => <Cell key={entry.name} fill={categorical[i % categorical.length]} />)}
                      <LabelList dataKey="count" position="right" fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>Most frequent sick bay visitors</h3>
              {topSickBayStudents.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={Math.max(200, topSickBayStudents.length * 34)}>
                  <BarChart data={topSickBayStudents} layout="vertical" margin={{ left: 8, right: 40 }}>
                    <CartesianGrid horizontal={false} stroke={chrome.grid} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <YAxis type="category" dataKey="name" width={140} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="count" name="Visits" fill={categorical[0]} radius={[0, 4, 4, 0]}>
                      <LabelList dataKey="count" position="right" fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card chart-card-wide">
              <h3>Cumulative sick bay visits over time</h3>
              {sickBayTrendData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={sickBayTrendData} margin={{ left: 8, right: 16, top: 8 }}>
                    <defs>
                      <linearGradient id="sickBayTrendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={categorical[0]} stopOpacity={0.35} />
                        <stop offset="100%" stopColor={categorical[0]} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis dataKey="date" tick={{ fill: chrome.tick, fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Area type="monotone" dataKey="count" name="Cumulative visits" stroke={categorical[0]} fill="url(#sickBayTrendFill)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>Medication given (top 10)</h3>
              {medicationData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={Math.max(200, medicationData.length * 34)}>
                  <BarChart data={medicationData} layout="vertical" margin={{ left: 8, right: 40 }}>
                    <CartesianGrid horizontal={false} stroke={chrome.grid} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <YAxis type="category" dataKey="name" width={140} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="count" name="Doses given" fill={categorical[1]} radius={[0, 4, 4, 0]}>
                      <LabelList dataKey="count" position="right" fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>Immunizations by vaccine</h3>
              {vaccineData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={Math.max(200, vaccineData.length * 34)}>
                  <BarChart data={vaccineData} layout="vertical" margin={{ left: 8, right: 40 }}>
                    <CartesianGrid horizontal={false} stroke={chrome.grid} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <YAxis type="category" dataKey="name" width={140} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="count" name="Records" radius={[0, 4, 4, 0]}>
                      {vaccineData.map((entry, i) => <Cell key={entry.name} fill={categorical[i % categorical.length]} />)}
                      <LabelList dataKey="count" position="right" fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {analytics.immunization.upcomingDue.length > 0 && (
              <div className="chart-card">
                <h3>Upcoming immunizations due</h3>
                <table className="chart-data-table">
                  <thead><tr><th>Student</th><th>Vaccine</th><th>Due date</th></tr></thead>
                  <tbody>
                    {analytics.immunization.upcomingDue.map((u) => (
                      <tr key={`${u.studentId}-${u.vaccine}-${u.nextDueDate}`}>
                        <td>{u.studentName}</td>
                        <td>{u.vaccine}</td>
                        <td>{formatDate(u.nextDueDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
