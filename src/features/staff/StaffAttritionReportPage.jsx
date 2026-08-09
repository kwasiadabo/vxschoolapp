import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList, Cell,
  AreaChart, Area,
} from 'recharts';
import { fetchStaffAttritionAnalytics } from './api';
import { formatMonthYear } from '../../lib/formatDate';
import { useTheme } from '../../store/ThemeContext';
import { ChevronIcon, TrendDownIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

// Same validated categorical/chrome palette as AttendanceAnalyticsPage and
// the other *AnalyticsPage.jsx files — one system across every analytics
// page.
const CATEGORICAL = {
  light: ['#2a78d6', '#1baf7a', '#eda100', '#008300', '#4a3aa7', '#e34948', '#e87ba4', '#eb6834'],
  dark: ['#3987e5', '#199e70', '#c98500', '#008300', '#9085e9', '#e66767', '#d55181', '#d95926'],
};
const CHROME = {
  light: { grid: '#e1e0d9', tick: '#52514e' },
  dark: { grid: '#2c2c2a', tick: '#c3c2b7' },
};

const SEPARATION_TYPE_LABELS = {
  RESIGNATION: 'Resignation',
  TERMINATION: 'Termination',
  RETIREMENT: 'Retirement',
  END_OF_CONTRACT: 'End of contract',
};

const emptyScope = { from: '', to: '' };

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

// "YYYY-MM" -> "Jan 26" (formatMonthYear's short form).
function monthLabel(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  return formatMonthYear(new Date(year, month - 1, 1), { short: true });
}

export function StaffAttritionReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { theme } = useTheme();
  const categorical = CATEGORICAL[theme] || CATEGORICAL.light;
  const chrome = CHROME[theme] || CHROME.light;

  const [scope, setScope] = useState(emptyScope);

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['staff-attrition-analytics', scope.from, scope.to],
    queryFn: () => fetchStaffAttritionAnalytics({ from: scope.from || undefined, to: scope.to || undefined }),
  });

  const trendData = useMemo(() => (analytics?.monthlyTrend || []).map((m) => ({
    name: monthLabel(m.month), rate: m.turnoverRatePercent, separations: m.separations, headcountEnd: m.headcountEnd,
  })), [analytics]);

  const breakdownData = useMemo(() => (analytics?.separationTypeBreakdown || [])
    .map((b) => ({ name: SEPARATION_TYPE_LABELS[b.separationType] || b.separationType, count: b.count }))
    .filter((b) => b.count > 0), [analytics]);

  const s = analytics?.summary;

  return (
    <div className="report-page-cards-blue">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><TrendDownIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Staff attrition report</h2>
          <p className="page-subhead">
            Monthly headcount and turnover across a date range — defaults to the last 12 months. Turnover rate is
            separations divided by headcount for that month, so a spike is easy to spot on the chart below.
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
          <label htmlFor="attrition-from">From</label>
          <DatePicker
            id="attrition-from"
            value={scope.from}
            onChange={(e) => setScope({ ...scope, from: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="attrition-to">To</label>
          <DatePicker
            id="attrition-to"
            value={scope.to}
            onChange={(e) => setScope({ ...scope, to: e.target.value })}
          />
        </div>
        {(scope.from || scope.to) && (
          <button type="button" onClick={() => setScope(emptyScope)}>Reset to last 12 months</button>
        )}
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : !analytics ? (
        <p className="cell-muted">No data available.</p>
      ) : (
        <>
          <div className="dashboard-grid">
            <div className="dashboard-card">
              <span className="dashboard-card-label">Current active headcount</span>
              <p className="dashboard-card-main">{s.currentActiveHeadcount}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Separations in range</span>
              <p className="dashboard-card-main">{s.totalSeparationsInRange}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Overall turnover rate</span>
              <p className="dashboard-card-main">{s.overallTurnoverRatePercent}%</p>
            </div>
          </div>

          <div className="chart-grid">
            <div className="chart-card chart-card-wide">
              <h3>Monthly turnover rate</h3>
              {trendData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={trendData} margin={{ left: 8, right: 16, top: 8 }}>
                    <defs>
                      <linearGradient id="staffTurnoverFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={categorical[0]} stopOpacity={0.35} />
                        <stop offset="100%" stopColor={categorical[0]} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis dataKey="name" tick={{ fill: chrome.tick, fontSize: 11 }} />
                    <YAxis tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip suffix="%" />} />
                    <Area
                      type="monotone"
                      dataKey="rate"
                      name="Turnover rate"
                      stroke={categorical[0]}
                      strokeWidth={2}
                      fill="url(#staffTurnoverFill)"
                      dot={{ r: 3, fill: categorical[0] }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            {breakdownData.length > 0 && (
              <div className="chart-card">
                <h3>Separations by type</h3>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={breakdownData} margin={{
                    left: 8, right: 16, top: 24, bottom: 0,
                  }}
                  >
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis dataKey="name" tick={{ fill: chrome.tick, fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="count" name="Separations" radius={[4, 4, 0, 0]}>
                      {breakdownData.map((entry, i) => (
                        <Cell key={entry.name} fill={categorical[i % categorical.length]} />
                      ))}
                      <LabelList dataKey="count" position="top" fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <table className="chart-data-table chart-data-table-header-light">
            <thead>
              <tr><th>Month</th><th>Headcount (end of month)</th><th>Separations</th><th>Turnover rate</th></tr>
            </thead>
            <tbody>
              {(analytics.monthlyTrend || []).map((m) => (
                <tr key={m.month}>
                  <td>{monthLabel(m.month)}</td>
                  <td>{m.headcountEnd}</td>
                  <td>{m.separations}</td>
                  <td>{m.turnoverRatePercent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
