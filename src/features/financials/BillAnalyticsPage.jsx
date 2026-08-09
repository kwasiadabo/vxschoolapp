import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LabelList, Cell,
  AreaChart, Area, PieChart, Pie,
} from 'recharts';
import { fetchBillAnalytics } from './api';
import { fetchAcademicYears, fetchTerms } from '../academic/api';
import { formatDate } from '../../lib/formatDate';
import { useTheme } from '../../store/ThemeContext';
import { ChevronIcon, TrendUpIcon } from '../../app/AppLayout';

// Categorical palette + status colors, validated for CVD separation and
// contrast against this app's actual light/dark chart surfaces (see the
// dataviz skill) — fixed slot order, never cycled/reassigned by filters.
const CATEGORICAL = {
  light: ['#2a78d6', '#1baf7a', '#eda100', '#008300', '#4a3aa7', '#e34948', '#e87ba4', '#eb6834'],
  dark: ['#3987e5', '#199e70', '#c98500', '#008300', '#9085e9', '#e66767', '#d55181', '#d95926'],
};
// Reuses the app's own Confirmed/Provisional badge colors so the charts read
// as the same status language as the bills table, not a separate palette.
const STATUS_COLORS = {
  light: { confirmed: '#065f46', provisional: '#b45309' },
  dark: { confirmed: '#6ee7b7', provisional: '#fbbf24' },
};
const CHROME = {
  light: { grid: '#e1e0d9', tick: '#52514e' },
  dark: { grid: '#2c2c2a', tick: '#c3c2b7' },
};

const emptyScope = { academicYearId: '', termId: '' };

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

function PieShareTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const entry = payload[0];
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-label">{entry.name}</p>
      <p className="chart-tooltip-row">
        <span style={{ color: entry.color }}>●</span> {formatGHSWhole(entry.value)} ({entry.payload.pct}%)
      </p>
    </div>
  );
}

export function BillAnalyticsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { theme } = useTheme();
  const categorical = CATEGORICAL[theme] || CATEGORICAL.light;
  const statusColors = STATUS_COLORS[theme] || STATUS_COLORS.light;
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

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['bill-analytics', scope.academicYearId, scope.termId],
    queryFn: () => fetchBillAnalytics({ academicYearId: scope.academicYearId, termId: scope.termId }),
    enabled: !!scope.academicYearId && !!scope.termId,
  });

  const feeTypeData = useMemo(() => (analytics?.byFeeType || []).map((f) => ({
    name: f.name, amount: toGHS(f.totalPesewas), count: f.count,
  })), [analytics]);

  const feeTypeShareData = useMemo(() => {
    const total = feeTypeData.reduce((sum, f) => sum + f.amount, 0);
    if (total === 0) return [];
    return feeTypeData.map((f) => ({ ...f, pct: Math.round((f.amount / total) * 1000) / 10 }));
  }, [feeTypeData]);

  const classData = useMemo(() => (analytics?.byClass || []).map((c) => ({
    name: c.levelName ? `${c.name} (${c.levelName})` : c.name,
    amount: toGHS(c.totalPesewas),
    count: c.count,
  })), [analytics]);

  const levelStatusData = useMemo(() => (analytics?.byLevel || []).map((l) => ({
    name: l.name,
    Confirmed: toGHS(l.confirmedPesewas),
    Provisional: toGHS(l.provisionalPesewas),
  })), [analytics]);

  const trendData = useMemo(() => (analytics?.confirmationTrend || []).map((t) => ({
    date: formatDate(t.date),
    amount: toGHS(t.cumulativePesewas),
  })), [analytics]);

  const distributionData = useMemo(() => (analytics?.amountDistribution || []).map((d) => ({
    range: `${toGHS(d.rangeStartPesewas).toLocaleString()}–${toGHS(d.rangeEndPesewas).toLocaleString()}`,
    count: d.count,
  })), [analytics]);

  const s = analytics?.summary;
  const coveragePct = s && s.totalStudents > 0 ? Math.round((s.billedStudents / s.totalStudents) * 100) : 0;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><TrendUpIcon /></span>
        <div className="page-header-text">
          <h2>Bill analytics</h2>
          <p className="page-subhead">
            Billing volume, confirmation status, arrears, and collection trends for one academic year and term. Total
            billed, billing coverage, and the all-time outstanding balance sit up top, with charts by fee item, level,
            and class further down.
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
          <label htmlFor="analytics-year">Academic year</label>
          <select id="analytics-year" value={scope.academicYearId} onChange={(e) => setScope({ ...scope, academicYearId: e.target.value })}>
            <option value="" disabled>Select year</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="analytics-term">Term</label>
          <select
            id="analytics-term"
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
        <p className="cell-muted">Select an academic year and term above to see analytics.</p>
      ) : isLoading ? (
        <p>Loading…</p>
      ) : !analytics || analytics.summary.totalBills === 0 ? (
        <p className="cell-muted">No bills for this year/term yet — generate some on the Billing page first.</p>
      ) : (
        <>
          <div className="dashboard-grid">
            <div className="dashboard-card">
              <span className="dashboard-card-label">Total billed</span>
              <p className="dashboard-card-main">{formatGHSWhole(toGHS(s.totalBilledPesewas))}</p>
              <p className="dashboard-card-meta">{s.totalBills} bill{s.totalBills === 1 ? '' : 's'}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Confirmed</span>
              <p className="dashboard-card-main" style={{ color: statusColors.confirmed }}>
                {formatGHSWhole(toGHS(s.confirmedPesewas))}
              </p>
              <p className="dashboard-card-meta">{s.confirmedCount} bill{s.confirmedCount === 1 ? '' : 's'}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Provisional</span>
              <p className="dashboard-card-main" style={{ color: statusColors.provisional }}>
                {formatGHSWhole(toGHS(s.provisionalPesewas))}
              </p>
              <p className="dashboard-card-meta">{s.provisionalCount} bill{s.provisionalCount === 1 ? '' : 's'}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Arrears carried forward</span>
              <p className="dashboard-card-main">{formatGHSWhole(toGHS(s.totalArrearsPesewas))}</p>
              <p className="dashboard-card-meta">{s.studentsWithArrearsCount} student{s.studentsWithArrearsCount === 1 ? '' : 's'}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Discounts given (sibling / individual)</span>
              <p className="dashboard-card-main">{formatGHSWhole(toGHS(-s.totalDiscountPesewas))}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Billing coverage</span>
              <p className="dashboard-card-main">{coveragePct}%</p>
              <p className="dashboard-card-meta">
                {s.billedStudents} of {s.totalStudents} active students billed ({s.unbilledStudents} not yet)
              </p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Outstanding balance (all-time)</span>
              <p className="dashboard-card-main">{formatGHSWhole(toGHS(analytics.schoolWide.outstandingBalancePesewas))}</p>
              <p className="dashboard-card-meta">
                {formatGHSWhole(toGHS(analytics.schoolWide.allTimeBilledPesewas))} billed vs {formatGHSWhole(toGHS(analytics.schoolWide.allTimePaidPesewas))} paid, across all terms
              </p>
            </div>
          </div>

          <div className="chart-grid">
            <div className="chart-card">
              <h3>Billed amount by fee item</h3>
              {feeTypeData.length === 0 ? <p className="cell-muted">No fee items billed.</p> : (
                <>
                  <ResponsiveContainer width="100%" height={Math.max(220, feeTypeData.length * 42)}>
                    <BarChart data={feeTypeData} layout="vertical" margin={{ left: 8, right: 40 }}>
                      <CartesianGrid horizontal={false} stroke={chrome.grid} />
                      <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                      <YAxis type="category" dataKey="name" width={110} tick={{ fill: chrome.tick, fontSize: 12 }} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                      <Bar dataKey="amount" name="Amount" radius={[0, 4, 4, 0]}>
                        {feeTypeData.map((entry, i) => (
                          <Cell key={entry.name} fill={categorical[i % categorical.length]} />
                        ))}
                        <LabelList dataKey="amount" position="right" formatter={(v) => v.toLocaleString()} fill={chrome.tick} fontSize={11} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <table className="chart-data-table">
                    <thead><tr><th>Fee item</th><th>Amount</th><th>Items</th></tr></thead>
                    <tbody>
                      {feeTypeData.map((f) => (
                        <tr key={f.name}><td>{f.name}</td><td>{formatGHSWhole(f.amount)}</td><td>{f.count}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>

            <div className="chart-card">
              <h3>Fee item contribution to total billed</h3>
              {feeTypeShareData.length === 0 ? <p className="cell-muted">No fee items billed.</p> : (
                <>
                  <ResponsiveContainer width="100%" height={280}>
                    <PieChart>
                      <Pie
                        data={feeTypeShareData}
                        dataKey="amount"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={2}
                        stroke="none"
                        label={({ percent }) => (percent >= 0.05 ? `${Math.round(percent * 1000) / 10}%` : '')}
                        labelLine={false}
                      >
                        {feeTypeShareData.map((entry, i) => (
                          <Cell key={entry.name} fill={categorical[i % categorical.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<PieShareTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <table className="chart-data-table">
                    <thead><tr><th>Fee item</th><th>Amount</th><th>Share</th></tr></thead>
                    <tbody>
                      {feeTypeShareData.map((f) => (
                        <tr key={f.name}><td>{f.name}</td><td>{formatGHSWhole(f.amount)}</td><td>{f.pct}%</td></tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>

            <div className="chart-card">
              <h3>Confirmed vs provisional by level</h3>
              {levelStatusData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={Math.max(220, levelStatusData.length * 48)}>
                  <BarChart data={levelStatusData} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <CartesianGrid horizontal={false} stroke={chrome.grid} />
                    <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                    <YAxis type="category" dataKey="name" width={100} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="Confirmed" stackId="status" fill={statusColors.confirmed} radius={[0, 0, 0, 0]} />
                    <Bar dataKey="Provisional" stackId="status" fill={statusColors.provisional} radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card chart-card-wide">
              <h3>Billed amount by class</h3>
              {classData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <>
                  <ResponsiveContainer width="100%" height={Math.max(260, classData.length * 34)}>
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
                    <thead>
                      <tr><th>Class</th><th>Bills</th><th>Confirmed</th><th>Provisional</th><th>Avg</th><th>Arrears</th></tr>
                    </thead>
                    <tbody>
                      {(analytics.byClass || []).map((c) => (
                        <tr key={c.classId}>
                          <td>{c.name}{c.levelName ? ` (${c.levelName})` : ''}</td>
                          <td>{c.count}</td>
                          <td>{c.confirmedCount}</td>
                          <td>{c.provisionalCount}</td>
                          <td>{formatGHSWhole(toGHS(c.avgPesewas))}</td>
                          <td>{c.arrearsPesewas > 0 ? formatGHSWhole(toGHS(c.arrearsPesewas)) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>

            <div className="chart-card">
              <h3>Cumulative confirmations over time</h3>
              {trendData.length === 0 ? (
                <p className="cell-muted">No bills confirmed yet this term.</p>
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={trendData} margin={{ left: 8, right: 16, top: 8 }}>
                    <defs>
                      <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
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
                      name="Cumulative confirmed"
                      stroke={categorical[0]}
                      strokeWidth={2}
                      fill="url(#trendFill)"
                      dot={{ r: 3, fill: categorical[0] }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>Bill amount distribution</h3>
              {distributionData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={distributionData} margin={{
                    left: 8, right: 16, top: 24, bottom: 0,
                  }}
                  >
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis dataKey="range" tick={{ fill: chrome.tick, fontSize: 11 }} />
                    <YAxis tick={{ fill: chrome.tick, fontSize: 12 }} allowDecimals={false} />
                    <Tooltip
                      content={({ active, payload, label }) => (active && payload?.length
                        ? (
                          <div className="chart-tooltip">
                            <p className="chart-tooltip-label">GH₵ {label}</p>
                            <p className="chart-tooltip-row">{payload[0].value} bill{payload[0].value === 1 ? '' : 's'}</p>
                          </div>
                        ) : null)}
                      cursor={{ fill: chrome.grid }}
                    />
                    <Bar dataKey="count" name="Bills" fill={categorical[0]} radius={[4, 4, 0, 0]}>
                      <LabelList dataKey="count" position="top" fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>Top arrears</h3>
              {(analytics.arrearsTopStudents || []).length === 0 ? (
                <p className="cell-muted">No student currently carries arrears this term.</p>
              ) : (
                <table className="chart-data-table">
                  <thead><tr><th>Student</th><th>Class</th><th>Arrears</th></tr></thead>
                  <tbody>
                    {analytics.arrearsTopStudents.map((a) => (
                      <tr key={a.studentId}>
                        <td>{a.studentName} <span className="cell-muted">({a.studentNumber})</span></td>
                        <td>{a.classLabel || '—'}</td>
                        <td>{formatGHSWhole(toGHS(a.arrearsPesewas))}</td>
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
