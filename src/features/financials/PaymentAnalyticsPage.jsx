import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList, Cell,
  AreaChart, Area,
} from 'recharts';
import { fetchPaymentAnalytics } from './api';
import { DatePicker } from '../../components/DatePicker';
import { formatDate } from '../../lib/formatDate';
import { useTheme } from '../../store/ThemeContext';
import { ChevronIcon, PieChartIcon } from '../../app/AppLayout';

// Same validated palette + theme wiring as Bill analytics (BillAnalyticsPage.jsx)
// — reused verbatim rather than re-picked, per the dataviz skill: one system,
// not a new one per page.
const CATEGORICAL = {
  light: ['#2a78d6', '#1baf7a', '#eda100', '#008300', '#4a3aa7', '#e34948', '#e87ba4', '#eb6834'],
  dark: ['#3987e5', '#199e70', '#c98500', '#008300', '#9085e9', '#e66767', '#d55181', '#d95926'],
};
const CHROME = {
  light: { grid: '#e1e0d9', tick: '#52514e' },
  dark: { grid: '#2c2c2a', tick: '#c3c2b7' },
};

const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
};

function toGHS(pesewas) {
  return Math.round((pesewas || 0) / 100);
}

function formatGHSWhole(n) {
  return `GH₵ ${Number(n || 0).toLocaleString()}`;
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="chart-tooltip">
      {label && <p className="chart-tooltip-label">{label}</p>}
      {payload.map((entry) => (
        <p key={entry.dataKey || entry.name} className="chart-tooltip-row">
          <span style={{ color: entry.color }}>●</span> {entry.name}: {formatGHSWhole(entry.value)}
        </p>
      ))}
    </div>
  );
}

export function PaymentAnalyticsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { theme } = useTheme();
  const categorical = CATEGORICAL[theme] || CATEGORICAL.light;
  const chrome = CHROME[theme] || CHROME.light;

  const [range, setRange] = useState({ from: daysAgo(30), to: today() });

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['payment-analytics', range.from, range.to],
    queryFn: () => fetchPaymentAnalytics({ from: range.from, to: range.to }),
    enabled: !!range.from && !!range.to,
  });

  const methodData = useMemo(() => (analytics?.byMethod || []).map((m) => ({
    name: m.label, amount: toGHS(m.totalPesewas), count: m.count,
  })), [analytics]);

  const levelData = useMemo(() => (analytics?.byLevel || []).map((l) => ({
    name: l.name, amount: toGHS(l.totalPesewas), count: l.count,
  })), [analytics]);

  const classData = useMemo(() => (analytics?.byClass || []).map((c) => ({
    name: c.levelName ? `${c.name} (${c.levelName})` : c.name,
    amount: toGHS(c.totalPesewas),
    count: c.count,
  })), [analytics]);

  const weekdayData = useMemo(() => (analytics?.byWeekday || []).map((w) => ({
    name: w.weekday.slice(0, 3), amount: toGHS(w.totalPesewas), count: w.count,
  })), [analytics]);

  const cumulativeTrendData = useMemo(() => (analytics?.trend || []).map((t) => ({
    date: formatDate(t.date), amount: toGHS(t.cumulativePesewas),
  })), [analytics]);

  const dailyTrendData = useMemo(() => (analytics?.trend || []).map((t) => ({
    date: formatDate(t.date), amount: toGHS(t.totalPesewas), count: t.count,
  })), [analytics]);

  const s = analytics?.summary;
  const c = analytics?.collection;
  const collectionRate = c?.collectionRatePercent ?? 0;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><PieChartIcon /></span>
        <div className="page-header-text">
          <h2>Payment Analytics</h2>
          <p className="page-subhead">
            Collection volume, method mix, class breakdown, and trends for fee payments over a date range. Use the
            method mix to see how much comes in by cash versus mobile money or bank transfer, and the trend chart to
            spot collection spikes around bill due dates.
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
          <label htmlFor="payment-analytics-from">From</label>
          <DatePicker
            id="payment-analytics-from"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="payment-analytics-to">To</label>
          <DatePicker
            id="payment-analytics-to"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : !analytics || s.totalPayments === 0 ? (
        <p className="cell-muted">No payments recorded for this period.</p>
      ) : (
        <>
          <div className="dashboard-grid">
            <div className="dashboard-card">
              <span className="dashboard-card-label">Total collected</span>
              <p className="dashboard-card-main">{formatGHSWhole(toGHS(s.totalPesewas))}</p>
              <p className="dashboard-card-meta">{s.totalPayments} payment{s.totalPayments === 1 ? '' : 's'}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Average payment</span>
              <p className="dashboard-card-main">{formatGHSWhole(toGHS(s.averagePesewas))}</p>
              <p className="dashboard-card-meta">per payment, this period</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Students who paid</span>
              <p className="dashboard-card-main">{s.uniqueStudents}</p>
              <p className="dashboard-card-meta">unique students, this period</p>
            </div>
            <div className="dashboard-card gauge-card">
              <span className="dashboard-card-label">Collection rate (all-time)</span>
              <div className="gauge-value-row">
                <span className="gauge-value">{collectionRate}%</span>
              </div>
              <div className="gauge-track">
                <div
                  className="gauge-fill"
                  style={{ width: `${Math.min(100, collectionRate)}%`, background: categorical[0] }}
                />
              </div>
              <div className="gauge-legend">
                <span>{formatGHSWhole(toGHS(c.allTimePaidPesewas))} collected</span>
                <span>{formatGHSWhole(toGHS(c.allTimeBilledPesewas))} billed</span>
              </div>
            </div>
          </div>

          <div className="chart-grid">
            <div className="chart-card">
              <h3>Collected by payment method</h3>
              {methodData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <>
                  <ResponsiveContainer width="100%" height={Math.max(180, methodData.length * 46)}>
                    <BarChart data={methodData} layout="vertical" margin={{ left: 8, right: 40 }}>
                      <CartesianGrid horizontal={false} stroke={chrome.grid} />
                      <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                      <YAxis type="category" dataKey="name" width={100} tick={{ fill: chrome.tick, fontSize: 12 }} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                      <Bar dataKey="amount" name="Amount" radius={[0, 4, 4, 0]}>
                        {methodData.map((entry, i) => (
                          <Cell key={entry.name} fill={categorical[i % categorical.length]} />
                        ))}
                        <LabelList dataKey="amount" position="right" formatter={(v) => v.toLocaleString()} fill={chrome.tick} fontSize={11} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <table className="chart-data-table">
                    <thead><tr><th>Method</th><th>Amount</th><th>Payments</th></tr></thead>
                    <tbody>
                      {methodData.map((m) => (
                        <tr key={m.name}><td>{m.name}</td><td>{formatGHSWhole(m.amount)}</td><td>{m.count}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>

            <div className="chart-card">
              <h3>Collected by day of week</h3>
              {weekdayData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={weekdayData} margin={{
                    left: 8, right: 16, top: 24, bottom: 0,
                  }}
                  >
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis dataKey="name" tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <YAxis tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="amount" name="Amount" fill={categorical[0]} radius={[4, 4, 0, 0]}>
                      <LabelList dataKey="amount" position="top" formatter={(v) => v.toLocaleString()} fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card chart-card-wide">
              <h3>Collected by class</h3>
              {classData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <>
                  <ResponsiveContainer width="100%" height={Math.max(220, classData.length * 34)}>
                    <BarChart data={classData} layout="vertical" margin={{ left: 8, right: 40 }}>
                      <CartesianGrid horizontal={false} stroke={chrome.grid} />
                      <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                      <YAxis type="category" dataKey="name" width={140} tick={{ fill: chrome.tick, fontSize: 12 }} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                      <Bar dataKey="amount" name="Amount" fill={categorical[0]} radius={[0, 4, 4, 0]}>
                        <LabelList dataKey="amount" position="right" formatter={(v) => v.toLocaleString()} fill={chrome.tick} fontSize={11} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <table className="chart-data-table">
                    <thead><tr><th>Class</th><th>Amount</th><th>Payments</th></tr></thead>
                    <tbody>
                      {classData.map((cls) => (
                        <tr key={cls.name}><td>{cls.name}</td><td>{formatGHSWhole(cls.amount)}</td><td>{cls.count}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>

            {levelData.length > 0 && (
              <div className="chart-card">
                <h3>Collected by level</h3>
                <ResponsiveContainer width="100%" height={Math.max(180, levelData.length * 42)}>
                  <BarChart data={levelData} layout="vertical" margin={{ left: 8, right: 40 }}>
                    <CartesianGrid horizontal={false} stroke={chrome.grid} />
                    <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                    <YAxis type="category" dataKey="name" width={100} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="amount" name="Amount" fill={categorical[0]} radius={[0, 4, 4, 0]}>
                      <LabelList dataKey="amount" position="right" formatter={(v) => v.toLocaleString()} fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="chart-card">
              <h3>Cumulative collected over time</h3>
              {cumulativeTrendData.length === 0 ? (
                <p className="cell-muted">No payments recorded yet in this period.</p>
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={cumulativeTrendData} margin={{ left: 8, right: 16, top: 8 }}>
                    <defs>
                      <linearGradient id="paymentTrendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={categorical[0]} stopOpacity={0.35} />
                        <stop offset="100%" stopColor={categorical[0]} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis dataKey="date" tick={{ fill: chrome.tick, fontSize: 11 }} />
                    <YAxis tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                    <Tooltip content={<ChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="amount"
                      name="Cumulative collected"
                      stroke={categorical[0]}
                      strokeWidth={2}
                      fill="url(#paymentTrendFill)"
                      dot={{ r: 3, fill: categorical[0] }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>Daily collected</h3>
              {dailyTrendData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={dailyTrendData} margin={{
                    left: 8, right: 16, top: 8, bottom: 0,
                  }}
                  >
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis dataKey="date" tick={{ fill: chrome.tick, fontSize: 11 }} />
                    <YAxis tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="amount" name="Collected" fill={categorical[0]} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
