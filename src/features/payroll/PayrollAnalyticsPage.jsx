import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList, Cell, Area, Legend,
  LineChart, Line, ComposedChart,
} from 'recharts';
import { fetchPayrollAnalytics, fetchPayrollRuns } from './api';
import { MultiSelect } from '../../components/MultiSelect';
import { useTheme } from '../../store/ThemeContext';
import { DatePicker } from '../../components/DatePicker';
import { ChevronIcon, PeopleChartIcon } from '../../app/AppLayout';

// Same validated palette + theme wiring as Expense/Payment/Bill analytics —
// reused verbatim per the dataviz skill: one system, not a new one per page.
const CATEGORICAL = {
  light: ['#2a78d6', '#1baf7a', '#eda100', '#008300', '#4a3aa7', '#e34948', '#e87ba4', '#eb6834'],
  dark: ['#3987e5', '#199e70', '#c98500', '#008300', '#9085e9', '#e66767', '#d55181', '#d95926'],
};
const CHROME = {
  light: { grid: '#e1e0d9', tick: '#52514e' },
  dark: { grid: '#2c2c2a', tick: '#c3c2b7' },
};

const STAFF_TYPE_LABELS = { TEACHING: 'Teaching', NON_TEACHING: 'Non-Teaching' };
const EMPTY_ARRAY = [];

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

function PercentTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="chart-tooltip">
      {label && <p className="chart-tooltip-label">{label}</p>}
      {payload.map((entry) => (
        <p key={entry.dataKey || entry.name} className="chart-tooltip-row">
          <span style={{ color: entry.color }}>●</span> {entry.name}: {entry.value}%
        </p>
      ))}
    </div>
  );
}

// Payroll's trend is naturally one data point per pay period (a run already
// is one period's aggregate) — unlike expense analytics there's no daily
// bucketing decision to make. Two ways to scope which periods are included:
// a From/To date range (contiguous), or an explicit multi-select of specific
// periods (arbitrary subset) — the picker takes precedence when non-empty,
// mirrored server-side in payroll/service.js#getPayrollAnalytics.
export function PayrollAnalyticsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { theme } = useTheme();
  const categorical = CATEGORICAL[theme] || CATEGORICAL.light;
  const chrome = CHROME[theme] || CHROME.light;

  const [range, setRange] = useState({ from: '', to: '' });
  const [selectedRunIds, setSelectedRunIds] = useState([]);

  const { data: allRuns = EMPTY_ARRAY } = useQuery({ queryKey: ['payroll-runs'], queryFn: fetchPayrollRuns });
  const periodOptions = allRuns.map((r) => ({ value: r.id, label: r.payPeriodLabel }));

  const { data: analytics, isLoading, isError, error } = useQuery({
    queryKey: ['payroll-analytics', range.from, range.to, selectedRunIds],
    queryFn: () => fetchPayrollAnalytics({ ...range, runIds: selectedRunIds }),
  });

  const trendData = useMemo(() => (analytics?.trend || []).map((t) => ({
    period: t.payPeriodLabel,
    gross: toGHS(t.grossPesewas),
    net: toGHS(t.netPesewas),
    employerCost: toGHS(t.employerCostPesewas),
    paye: toGHS(t.payePesewas),
    ssnitEmployee: toGHS(t.ssnitEmployeePesewas),
    ssnitEmployer: toGHS(t.ssnitEmployerPesewas),
    otherDeductions: toGHS(t.otherDeductionsPesewas),
    basic: toGHS(t.totalBasicPesewas),
    allowances: toGHS(t.totalAllowancesPesewas),
    headcount: t.headcount,
    avgNetPerStaff: t.headcount ? toGHS(t.netPesewas / t.headcount) : 0,
    payeEffectiveRate: t.grossPesewas ? Math.round((t.payePesewas / t.grossPesewas) * 1000) / 10 : 0,
  })), [analytics]);

  const positionData = useMemo(() => (analytics?.byPosition || []).map((p) => ({
    name: p.position, amount: toGHS(p.totalGrossPesewas), count: p.count,
  })), [analytics]);

  const staffTypeData = useMemo(() => (analytics?.byStaffType || []).map((s) => ({
    name: STAFF_TYPE_LABELS[s.staffType] || s.staffType, amount: toGHS(s.totalGrossPesewas), count: s.count,
  })), [analytics]);

  const s = analytics?.summary;

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><PeopleChartIcon /></span>
        <div className="page-header-text">
          <h2>Payroll Analytics</h2>
          <p className="page-subhead">
            Cost and headcount trends across payroll runs — gross vs net pay, allowances vs deductions, statutory
            deductions, and cost by position/staff type. Choose a date range to see how payroll cost is trending over
            time, not just for the most recent run.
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
          <label htmlFor="payroll-analytics-from">From</label>
          <DatePicker
            id="payroll-analytics-from"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
            disabled={selectedRunIds.length > 0}
          />
        </div>
        <div className="form-field">
          <label htmlFor="payroll-analytics-to">To</label>
          <DatePicker
            id="payroll-analytics-to"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
            disabled={selectedRunIds.length > 0}
          />
        </div>
        <div className="form-field">
          <label id="payroll-analytics-periods-label">Or pick specific periods</label>
          <MultiSelect
            options={periodOptions}
            values={selectedRunIds}
            onChange={setSelectedRunIds}
            placeholder="All periods in range"
            ariaLabelledBy="payroll-analytics-periods-label"
            searchable
          />
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : isError ? (
        <p className="form-error">{error?.response?.data?.error || 'Failed to load payroll analytics.'}</p>
      ) : !analytics || s.totalRuns === 0 ? (
        <p className="cell-muted">No payroll runs in this selection yet.</p>
      ) : (
        <>
          <div className="dashboard-grid">
            <div className="dashboard-card">
              <span className="dashboard-card-label">Total payroll cost</span>
              <p className="dashboard-card-main">{formatGHSWhole(toGHS(s.grossPesewas))}</p>
              <p className="dashboard-card-meta">{s.totalRuns} run{s.totalRuns === 1 ? '' : 's'}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Total employer cost</span>
              <p className="dashboard-card-main">{formatGHSWhole(toGHS(s.employerCostPesewas))}</p>
              <p className="dashboard-card-meta">gross pay + employer SSNIT (13%)</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Average gross per run</span>
              <p className="dashboard-card-main">{formatGHSWhole(toGHS(s.averageGrossPerRunPesewas))}</p>
              <p className="dashboard-card-meta">avg. {s.averageHeadcountPerRun} staff paid per run</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Latest run vs previous</span>
              <p className="dashboard-card-main">
                {s.momGrossChangePercent === null ? '—' : `${s.momGrossChangePercent > 0 ? '+' : ''}${s.momGrossChangePercent}%`}
              </p>
              <p className="dashboard-card-meta">gross pay, period over period</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Total allowances</span>
              <p className="dashboard-card-main">{formatGHSWhole(toGHS(s.totalAllowancesPesewas))}</p>
              <p className="dashboard-card-meta">above basic salary, taxable or not</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Total other deductions</span>
              <p className="dashboard-card-main">{formatGHSWhole(toGHS(s.otherDeductionsPesewas))}</p>
              <p className="dashboard-card-meta">non-statutory (loans, uniforms, etc.)</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Average net pay per staff</span>
              <p className="dashboard-card-main">{formatGHSWhole(toGHS(s.averageNetPerStaffPesewas))}</p>
              <p className="dashboard-card-meta">across all payslips in scope</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Effective PAYE rate</span>
              <p className="dashboard-card-main">{s.effectivePayeRatePercent}%</p>
              <p className="dashboard-card-meta">total PAYE ÷ total gross pay</p>
            </div>
          </div>

          <div className="chart-grid">
            <div className="chart-card chart-card-wide">
              <h3>Gross, net &amp; employer cost by period</h3>
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart data={trendData} margin={{ left: 8, right: 16, top: 8 }}>
                  <defs>
                    <linearGradient id="payrollGrossFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={categorical[0]} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={categorical[0]} stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="payrollNetFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={categorical[1]} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={categorical[1]} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke={chrome.grid} />
                  <XAxis dataKey="period" tick={{ fill: chrome.tick, fontSize: 11 }} />
                  <YAxis tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12, color: chrome.tick }} />
                  <Area
                    type="monotone"
                    dataKey="gross"
                    name="Gross pay"
                    stroke={categorical[0]}
                    strokeWidth={2}
                    fill="url(#payrollGrossFill)"
                    dot={{ r: 3, fill: categorical[0] }}
                  />
                  <Area
                    type="monotone"
                    dataKey="net"
                    name="Net pay"
                    stroke={categorical[1]}
                    strokeWidth={2}
                    fill="url(#payrollNetFill)"
                    dot={{ r: 3, fill: categorical[1] }}
                  />
                  <Line
                    type="monotone"
                    dataKey="employerCost"
                    name="Employer cost"
                    stroke={categorical[4]}
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    dot={{ r: 3, fill: categorical[4] }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card chart-card-wide">
              <h3>Deductions by period</h3>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={trendData} margin={{
                  left: 8, right: 16, top: 8, bottom: 0,
                }}
                >
                  <CartesianGrid vertical={false} stroke={chrome.grid} />
                  <XAxis dataKey="period" tick={{ fill: chrome.tick, fontSize: 11 }} />
                  <YAxis tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                  <Legend wrapperStyle={{ fontSize: 12, color: chrome.tick }} />
                  <Bar dataKey="paye" name="PAYE" stackId="deductions" fill={categorical[2]} />
                  <Bar dataKey="ssnitEmployee" name="SSNIT (employee)" stackId="deductions" fill={categorical[3]} />
                  <Bar dataKey="ssnitEmployer" name="SSNIT (employer)" stackId="deductions" fill={categorical[4]} />
                  <Bar dataKey="otherDeductions" name="Other deductions" stackId="deductions" fill={categorical[5]} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card chart-card-wide">
              <h3>Basic salary vs allowances by period</h3>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={trendData} margin={{
                  left: 8, right: 16, top: 8, bottom: 0,
                }}
                >
                  <CartesianGrid vertical={false} stroke={chrome.grid} />
                  <XAxis dataKey="period" tick={{ fill: chrome.tick, fontSize: 11 }} />
                  <YAxis tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                  <Legend wrapperStyle={{ fontSize: 12, color: chrome.tick }} />
                  <Bar dataKey="basic" name="Basic salary" stackId="composition" fill={categorical[0]} />
                  <Bar dataKey="allowances" name="Allowances" stackId="composition" fill={categorical[1]} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card">
              <h3>Headcount by period</h3>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={trendData} margin={{
                  left: 8, right: 16, top: 8, bottom: 0,
                }}
                >
                  <CartesianGrid vertical={false} stroke={chrome.grid} />
                  <XAxis dataKey="period" tick={{ fill: chrome.tick, fontSize: 11 }} />
                  <YAxis tick={{ fill: chrome.tick, fontSize: 12 }} allowDecimals={false} />
                  <Tooltip cursor={{ fill: chrome.grid }} />
                  <Bar dataKey="headcount" name="Staff paid" fill={categorical[0]} radius={[4, 4, 0, 0]}>
                    <LabelList dataKey="headcount" position="top" fill={chrome.tick} fontSize={11} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card">
              <h3>Average net pay per staff by period</h3>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={trendData} margin={{
                  left: 8, right: 16, top: 8, bottom: 0,
                }}
                >
                  <CartesianGrid vertical={false} stroke={chrome.grid} />
                  <XAxis dataKey="period" tick={{ fill: chrome.tick, fontSize: 11 }} />
                  <YAxis tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                  <Bar dataKey="avgNetPerStaff" name="Avg net pay" fill={categorical[1]} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card">
              <h3>Effective PAYE rate by period</h3>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={trendData} margin={{
                  left: 8, right: 16, top: 8, bottom: 0,
                }}
                >
                  <CartesianGrid vertical={false} stroke={chrome.grid} />
                  <XAxis dataKey="period" tick={{ fill: chrome.tick, fontSize: 11 }} />
                  <YAxis tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip content={<PercentTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="payeEffectiveRate"
                    name="Effective PAYE rate"
                    stroke={categorical[2]}
                    strokeWidth={2}
                    dot={{ r: 3, fill: categorical[2] }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card">
              <h3>Cost by position</h3>
              {positionData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <>
                  <ResponsiveContainer width="100%" height={Math.max(180, positionData.length * 40)}>
                    <BarChart data={positionData} layout="vertical" margin={{ left: 8, right: 40 }}>
                      <CartesianGrid horizontal={false} stroke={chrome.grid} />
                      <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                      <YAxis type="category" dataKey="name" width={130} tick={{ fill: chrome.tick, fontSize: 12 }} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                      <Bar dataKey="amount" name="Gross cost" radius={[0, 4, 4, 0]}>
                        {positionData.map((entry, i) => (
                          <Cell key={entry.name} fill={categorical[i % categorical.length]} />
                        ))}
                        <LabelList dataKey="amount" position="right" formatter={(v) => v.toLocaleString()} fill={chrome.tick} fontSize={11} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <table className="chart-data-table">
                    <thead><tr><th>Position</th><th>Cost</th><th>Payslips</th></tr></thead>
                    <tbody>
                      {positionData.map((p) => (
                        <tr key={p.name}><td>{p.name}</td><td>{formatGHSWhole(p.amount)}</td><td>{p.count}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>

            <div className="chart-card">
              <h3>Cost by staff type</h3>
              {staffTypeData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={Math.max(140, staffTypeData.length * 46)}>
                  <BarChart data={staffTypeData} layout="vertical" margin={{ left: 8, right: 40 }}>
                    <CartesianGrid horizontal={false} stroke={chrome.grid} />
                    <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                    <YAxis type="category" dataKey="name" width={110} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="amount" name="Gross cost" fill={categorical[0]} radius={[0, 4, 4, 0]}>
                      <LabelList dataKey="amount" position="right" formatter={(v) => v.toLocaleString()} fill={chrome.tick} fontSize={11} />
                    </Bar>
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
