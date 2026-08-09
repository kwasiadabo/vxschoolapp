import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList, Cell, AreaChart, Area,
} from 'recharts';
import { fetchExpenseAnalytics } from './api';
import { formatDate } from '../../lib/formatDate';
import { useTheme } from '../../store/ThemeContext';
import { ChevronIcon, TrendDownIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

// Same validated palette + theme wiring as Payment/Bill analytics — reused
// verbatim rather than re-picked, per the dataviz skill: one system, not a
// new one per page.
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

export function ExpenseAnalyticsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { theme } = useTheme();
  const categorical = CATEGORICAL[theme] || CATEGORICAL.light;
  const chrome = CHROME[theme] || CHROME.light;

  const [range, setRange] = useState({ from: daysAgo(30), to: today() });

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['expense-analytics', range.from, range.to],
    queryFn: () => fetchExpenseAnalytics({ from: range.from, to: range.to }),
    enabled: !!range.from && !!range.to,
  });

  const categoryData = useMemo(() => (analytics?.byCategory || []).map((c) => ({
    name: c.label, amount: toGHS(c.totalPesewas), count: c.count,
  })), [analytics]);

  const itemData = useMemo(() => (analytics?.byExpenseItem || []).map((i) => ({
    name: i.name, amount: toGHS(i.totalPesewas), count: i.count,
  })), [analytics]);

  const methodData = useMemo(() => (analytics?.byMethod || []).map((m) => ({
    name: m.label, amount: toGHS(m.totalPesewas), count: m.count,
  })), [analytics]);

  const cumulativeTrendData = useMemo(() => (analytics?.trend || []).map((t) => ({
    date: formatDate(t.date), amount: toGHS(t.cumulativePesewas),
  })), [analytics]);

  const dailyTrendData = useMemo(() => (analytics?.trend || []).map((t) => ({
    date: formatDate(t.date), amount: toGHS(t.totalPesewas), count: t.count,
  })), [analytics]);

  const s = analytics?.summary;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><TrendDownIcon /></span>
        <div className="page-header-text">
          <h2>Expense Analytics</h2>
          <p className="page-subhead">
            Spend by category, item, and payment method, plus the trend over a selected date range — approved
            (recorded) expenses only. Pending and rejected requests aren&apos;t counted, since they never posted to
            the ledger.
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
          <label htmlFor="expense-analytics-from">From</label>
          <DatePicker
            id="expense-analytics-from"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="expense-analytics-to">To</label>
          <DatePicker
            id="expense-analytics-to"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : !analytics || s.totalExpenses === 0 ? (
        <p className="cell-muted">No approved expenses recorded for this period.</p>
      ) : (
        <>
          <div className="dashboard-grid">
            <div className="dashboard-card">
              <span className="dashboard-card-label">Total spent</span>
              <p className="dashboard-card-main">{formatGHSWhole(toGHS(s.totalPesewas))}</p>
              <p className="dashboard-card-meta">{s.totalExpenses} expense{s.totalExpenses === 1 ? '' : 's'}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Average expense</span>
              <p className="dashboard-card-main">{formatGHSWhole(toGHS(s.averagePesewas))}</p>
              <p className="dashboard-card-meta">per expense, this period</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Categories spent on</span>
              <p className="dashboard-card-main">{categoryData.length}</p>
              <p className="dashboard-card-meta">of 6 expense categories</p>
            </div>
          </div>

          <div className="chart-grid">
            <div className="chart-card">
              <h3>Spent by category</h3>
              {categoryData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <>
                  <ResponsiveContainer width="100%" height={Math.max(180, categoryData.length * 46)}>
                    <BarChart data={categoryData} layout="vertical" margin={{ left: 8, right: 40 }}>
                      <CartesianGrid horizontal={false} stroke={chrome.grid} />
                      <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                      <YAxis type="category" dataKey="name" width={100} tick={{ fill: chrome.tick, fontSize: 12 }} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                      <Bar dataKey="amount" name="Amount" radius={[0, 4, 4, 0]}>
                        {categoryData.map((entry, i) => (
                          <Cell key={entry.name} fill={categorical[i % categorical.length]} />
                        ))}
                        <LabelList dataKey="amount" position="right" formatter={(v) => v.toLocaleString()} fill={chrome.tick} fontSize={11} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <table className="chart-data-table">
                    <thead><tr><th>Category</th><th>Amount</th><th>Expenses</th></tr></thead>
                    <tbody>
                      {categoryData.map((c) => (
                        <tr key={c.name}><td>{c.name}</td><td>{formatGHSWhole(c.amount)}</td><td>{c.count}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>

            <div className="chart-card">
              <h3>Spent by payment method</h3>
              {methodData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={Math.max(180, methodData.length * 46)}>
                  <BarChart data={methodData} layout="vertical" margin={{ left: 8, right: 40 }}>
                    <CartesianGrid horizontal={false} stroke={chrome.grid} />
                    <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                    <YAxis type="category" dataKey="name" width={100} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="amount" name="Amount" fill={categorical[0]} radius={[0, 4, 4, 0]}>
                      <LabelList dataKey="amount" position="right" formatter={(v) => v.toLocaleString()} fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card chart-card-wide">
              <h3>Spent by expense item</h3>
              {itemData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <>
                  <ResponsiveContainer width="100%" height={Math.max(220, itemData.length * 34)}>
                    <BarChart data={itemData} layout="vertical" margin={{ left: 8, right: 40 }}>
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
                    <thead><tr><th>Item</th><th>Amount</th><th>Expenses</th></tr></thead>
                    <tbody>
                      {itemData.map((i) => (
                        <tr key={i.name}><td>{i.name}</td><td>{formatGHSWhole(i.amount)}</td><td>{i.count}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>

            <div className="chart-card">
              <h3>Cumulative spent over time</h3>
              {cumulativeTrendData.length === 0 ? (
                <p className="cell-muted">No expenses recorded yet in this period.</p>
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={cumulativeTrendData} margin={{ left: 8, right: 16, top: 8 }}>
                    <defs>
                      <linearGradient id="expenseTrendFill" x1="0" y1="0" x2="0" y2="1">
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
                      name="Cumulative spent"
                      stroke={categorical[0]}
                      strokeWidth={2}
                      fill="url(#expenseTrendFill)"
                      dot={{ r: 3, fill: categorical[0] }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>Daily spent</h3>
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
                    <Bar dataKey="amount" name="Spent" fill={categorical[0]} radius={[4, 4, 0, 0]} />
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
