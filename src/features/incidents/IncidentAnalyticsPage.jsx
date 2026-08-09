import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList, Cell, AreaChart, Area,
} from 'recharts';
import { fetchIncidentAnalytics } from './api';
import { CATEGORY_LABELS, SEVERITY_LABELS, ACTION_TYPE_LABELS } from './constants';
import { DatePicker } from '../../components/DatePicker';
import { formatDate } from '../../lib/formatDate';
import { useTheme } from '../../store/ThemeContext';
import { AnalyticsIcon, ChevronIcon } from '../../app/AppLayout';

// Same validated palette/chrome as BillAnalyticsPage — one shared visual
// language for every analytics page in this app, not a per-page one-off.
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

export function IncidentAnalyticsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { theme } = useTheme();
  const categorical = CATEGORICAL[theme] || CATEGORICAL.light;
  const chrome = CHROME[theme] || CHROME.light;

  const [scope, setScope] = useState(emptyScope);

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['incident-analytics', scope],
    queryFn: () => fetchIncidentAnalytics(scope),
  });

  const categoryData = useMemo(() => (analytics?.byCategory || []).map((c) => ({
    name: CATEGORY_LABELS[c.category] || c.category, count: c.count,
  })), [analytics]);

  const severityData = useMemo(() => (analytics?.bySeverity || []).map((s) => ({
    name: SEVERITY_LABELS[s.severity] || s.severity, count: s.count,
  })), [analytics]);

  const actionTypeData = useMemo(() => (analytics?.byActionType || []).map((a) => ({
    name: ACTION_TYPE_LABELS[a.actionType] || a.actionType, count: a.count,
  })), [analytics]);

  const trendData = useMemo(() => {
    let cumulative = 0;
    return (analytics?.trend || []).map((t) => {
      cumulative += t.count;
      return { date: formatDate(t.date), count: cumulative };
    });
  }, [analytics]);

  const topSubjectsData = useMemo(() => (analytics?.topSubjects || []).map((s) => ({
    name: s.name || 'Unknown', count: s.count, subjectType: s.subjectType,
  })), [analytics]);

  const s = analytics?.summary;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><AnalyticsIcon /></span>
        <div className="page-header-text">
          <h2>Incident analytics</h2>
          <p className="page-subhead">
            Incident volume, severity, and disciplinary action trends across students and staff. Choose a date range
            below to see the breakdown by severity, subject type, and disciplinary action for that period.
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
          <label htmlFor="incident-analytics-from">From</label>
          <DatePicker
            id="incident-analytics-from"
            value={scope.from}
            onChange={(e) => setScope({ ...scope, from: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="incident-analytics-to">To</label>
          <DatePicker
            id="incident-analytics-to"
            value={scope.to}
            onChange={(e) => setScope({ ...scope, to: e.target.value })}
          />
        </div>
        {(scope.from || scope.to) && (
          <button type="button" onClick={() => setScope(emptyScope)}>Clear range</button>
        )}
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : !analytics || analytics.summary.totalIncidents === 0 ? (
        <p className="cell-muted">No incidents recorded {(scope.from || scope.to) ? 'in this date range' : 'yet'}.</p>
      ) : (
        <>
          <div className="dashboard-grid">
            <div className="dashboard-card">
              <span className="dashboard-card-label">Total incidents</span>
              <p className="dashboard-card-main">{s.totalIncidents}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Students involved</span>
              <p className="dashboard-card-main">{s.studentCount}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Staff involved</span>
              <p className="dashboard-card-main">{s.staffCount}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Open</span>
              <p className="dashboard-card-main">{s.openCount}</p>
              <p className="dashboard-card-meta">{s.resolvedCount} resolved</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">With disciplinary action</span>
              <p className="dashboard-card-main">{s.withActionCount}</p>
            </div>
          </div>

          <div className="chart-grid">
            <div className="chart-card">
              <h3>By category</h3>
              {categoryData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={Math.max(220, categoryData.length * 42)}>
                  <BarChart data={categoryData} layout="vertical" margin={{ left: 8, right: 40 }}>
                    <CartesianGrid horizontal={false} stroke={chrome.grid} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <YAxis type="category" dataKey="name" width={140} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="count" name="Incidents" radius={[0, 4, 4, 0]}>
                      {categoryData.map((entry, i) => (
                        <Cell key={entry.name} fill={categorical[i % categorical.length]} />
                      ))}
                      <LabelList dataKey="count" position="right" fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>By severity</h3>
              {severityData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={severityData} layout="vertical" margin={{ left: 8, right: 40 }}>
                    <CartesianGrid horizontal={false} stroke={chrome.grid} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <YAxis type="category" dataKey="name" width={100} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="count" name="Incidents" radius={[0, 4, 4, 0]}>
                      {severityData.map((entry, i) => (
                        <Cell key={entry.name} fill={categorical[i % categorical.length]} />
                      ))}
                      <LabelList dataKey="count" position="right" fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card chart-card-wide">
              <h3>Most-involved students &amp; staff</h3>
              {topSubjectsData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={Math.max(220, topSubjectsData.length * 34)}>
                  <BarChart data={topSubjectsData} layout="vertical" margin={{ left: 8, right: 40 }}>
                    <CartesianGrid horizontal={false} stroke={chrome.grid} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <YAxis type="category" dataKey="name" width={140} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="count" name="Incidents" fill={categorical[0]} radius={[0, 4, 4, 0]}>
                      <LabelList dataKey="count" position="right" fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>Disciplinary actions by type</h3>
              {actionTypeData.length === 0 ? <p className="cell-muted">No disciplinary actions recorded.</p> : (
                <ResponsiveContainer width="100%" height={Math.max(220, actionTypeData.length * 42)}>
                  <BarChart data={actionTypeData} layout="vertical" margin={{ left: 8, right: 40 }}>
                    <CartesianGrid horizontal={false} stroke={chrome.grid} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <YAxis type="category" dataKey="name" width={140} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="count" name="Actions" radius={[0, 4, 4, 0]}>
                      {actionTypeData.map((entry, i) => (
                        <Cell key={entry.name} fill={categorical[i % categorical.length]} />
                      ))}
                      <LabelList dataKey="count" position="right" fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>Cumulative incidents over time</h3>
              {trendData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={trendData} margin={{ left: 8, right: 16, top: 8 }}>
                    <defs>
                      <linearGradient id="incidentTrendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={categorical[0]} stopOpacity={0.35} />
                        <stop offset="100%" stopColor={categorical[0]} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis dataKey="date" tick={{ fill: chrome.tick, fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Area type="monotone" dataKey="count" name="Cumulative incidents" stroke={categorical[0]} fill="url(#incidentTrendFill)" strokeWidth={2} />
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
