import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList, Cell,
} from 'recharts';
import {
  fetchRevenueAnalytics, fetchTenantHealthAnalytics, fetchUsageAnalytics, runReminderSweepNow,
} from './api';
import { useTheme } from '../../store/ThemeContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { formatDate } from '../../lib/formatDate';
import { PageCard } from '../../components/PageCard';
import { AnalyticsIcon, ChevronIcon } from '../../app/AppLayout';

// Same validated palette + theme wiring reused verbatim across every
// analytics page in this app (DashboardPage.jsx, PaymentAnalyticsPage.jsx,
// BillAnalyticsPage.jsx) — per the dataviz skill: one system, not a new one
// per page.
const CATEGORICAL = {
  light: ['#2a78d6', '#1baf7a', '#eda100', '#008300', '#4a3aa7', '#e34948', '#e87ba4', '#eb6834'],
  dark: ['#3987e5', '#199e70', '#c98500', '#008300', '#9085e9', '#e66767', '#d55181', '#d95926'],
};
const CHROME = {
  light: { grid: '#e1e0d9', tick: '#52514e' },
  dark: { grid: '#2c2c2a', tick: '#c3c2b7' },
};

const PLAN_NAMES = {
  trial: 'Trial', tier_small: 'Starter', tier_medium: 'Growth', tier_large: 'Enterprise',
};

function toGHS(pesewas) {
  return Math.round((pesewas || 0) / 100);
}
function formatGHSWhole(n) {
  return `GH₵ ${Number(n || 0).toLocaleString()}`;
}
function planLabel(code) {
  return PLAN_NAMES[code] || code || '—';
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

function daysLeft(expiresAt) {
  if (!expiresAt) return null;
  return Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000));
}

export function AnalyticsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { theme } = useTheme();
  const categorical = CATEGORICAL[theme] || CATEGORICAL.light;
  const chrome = CHROME[theme] || CHROME.light;
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: revenue, isLoading: revenueLoading } = useQuery({
    queryKey: ['platform', 'analytics', 'revenue'],
    queryFn: fetchRevenueAnalytics,
  });
  const { data: tenantHealth, isLoading: healthLoading } = useQuery({
    queryKey: ['platform', 'analytics', 'tenant-health'],
    queryFn: fetchTenantHealthAnalytics,
  });
  const { data: usage, isLoading: usageLoading } = useQuery({
    queryKey: ['platform', 'analytics', 'usage'],
    queryFn: fetchUsageAnalytics,
  });

  const sweepMutation = useMutation({
    mutationFn: runReminderSweepNow,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['platform'] });
      toast.success(
        `Sweep complete: ${result.reminder14} 14-day, ${result.reminder3} 3-day reminders sent, `
        + `${result.suspended} suspended, ${result.errors} errors.`,
      );
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Reminder sweep failed.')),
  });

  const byTierData = useMemo(() => (revenue?.byTier || []).map((t) => ({
    name: planLabel(t.planCode), amount: toGHS(t.totalPesewas), count: Number(t.count),
  })), [revenue]);

  const revenueByMonth = useMemo(() => (usage?.growth?.revenueByMonth || [])
    .slice()
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => ({ name: m.month, amount: toGHS(m.totalPesewas) })), [usage]);

  const schoolsByMonth = useMemo(() => (usage?.growth?.schoolsByMonth || [])
    .slice()
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => ({ name: m.month, count: Number(m.count) })), [usage]);

  const statusCounts = tenantHealth?.statusCounts || [];
  const activeCount = statusCounts.filter((s) => s.status === 'active').reduce((sum, s) => sum + Number(s.count), 0);
  const trialCount = statusCounts.filter((s) => s.status === 'trial').reduce((sum, s) => sum + Number(s.count), 0);
  const suspendedCount = statusCounts.filter((s) => s.status === 'suspended').reduce((sum, s) => sum + Number(s.count), 0);
  const totalTenants = statusCounts.reduce((sum, s) => sum + Number(s.count), 0);

  const isLoading = revenueLoading || healthLoading || usageLoading;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><AnalyticsIcon /></span>
        <div>
          <h2>Platform Analytics</h2>
          <p className="page-subhead">
            Revenue, tenant health, and usage across every school on the platform. See revenue by plan tier and by
            month, plus how many new schools are onboarding each month.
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

      <div className="table-toolbar">
        <div className="table-toolbar-actions">
          <button type="button" onClick={() => sweepMutation.mutate()} disabled={sweepMutation.isPending}>
            {sweepMutation.isPending ? 'Running…' : 'Run reminder sweep now'}
          </button>
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          <div className="dashboard-grid">
            <div className="dashboard-card">
              <span className="dashboard-card-label">Total revenue</span>
              <p className="dashboard-card-main">{formatGHSWhole(toGHS(revenue?.totalRevenuePesewas))}</p>
              <p className="dashboard-card-meta">across all successful payments</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Tenants</span>
              <p className="dashboard-card-main">{totalTenants}</p>
              <p className="dashboard-card-meta">{activeCount} active · {trialCount} trial · {suspendedCount} suspended</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Students (platform-wide)</span>
              <p className="dashboard-card-main">{usage?.totalStudents ?? 0}</p>
              <p className="dashboard-card-meta">active, across every school</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Staff (platform-wide)</span>
              <p className="dashboard-card-main">{usage?.totalStaff ?? 0}</p>
              <p className="dashboard-card-meta">across every school</p>
            </div>
          </div>

          <div className="chart-grid">
            <div className="chart-card">
              <h3>Revenue by tier</h3>
              {byTierData.length === 0 ? <p className="cell-muted">No successful payments yet.</p> : (
                <>
                  <ResponsiveContainer width="100%" height={Math.max(160, byTierData.length * 46)}>
                    <BarChart data={byTierData} layout="vertical" margin={{ left: 8, right: 40 }}>
                      <CartesianGrid horizontal={false} stroke={chrome.grid} />
                      <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                      <YAxis type="category" dataKey="name" width={100} tick={{ fill: chrome.tick, fontSize: 12 }} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                      <Bar dataKey="amount" name="Revenue" radius={[0, 4, 4, 0]}>
                        {byTierData.map((entry, i) => (
                          <Cell key={entry.name} fill={categorical[i % categorical.length]} />
                        ))}
                        <LabelList dataKey="amount" position="right" formatter={(v) => v.toLocaleString()} fill={chrome.tick} fontSize={11} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <table className="chart-data-table">
                    <thead><tr><th>Tier</th><th>Revenue</th><th>Payments</th></tr></thead>
                    <tbody>
                      {byTierData.map((t) => (
                        <tr key={t.name}><td>{t.name}</td><td>{formatGHSWhole(t.amount)}</td><td>{t.count}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>

            <div className="chart-card">
              <h3>Revenue by month</h3>
              {revenueByMonth.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={revenueByMonth} margin={{
                    left: 8, right: 16, top: 8, bottom: 0,
                  }}
                  >
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis dataKey="name" tick={{ fill: chrome.tick, fontSize: 11 }} />
                    <YAxis tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="amount" name="Revenue" fill={categorical[0]} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="chart-card">
              <h3>New schools by month</h3>
              {schoolsByMonth.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={schoolsByMonth} margin={{
                    left: 8, right: 16, top: 24, bottom: 0,
                  }}
                  >
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis dataKey="name" tick={{ fill: chrome.tick, fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fill: chrome.tick, fontSize: 12 }} />
                    <Tooltip cursor={{ fill: chrome.grid }} />
                    <Bar dataKey="count" name="New schools" fill={categorical[1]} radius={[4, 4, 0, 0]}>
                      <LabelList dataKey="count" position="top" fill={chrome.tick} fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <PageCard style={{ marginTop: '2rem' }}>
            <PageCard.Header>
              <h3>Expiring soon (within 14 days)</h3>
            </PageCard.Header>
            <PageCard.Body flush>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>Name</th><th>Code</th><th>Plan</th><th>Expires</th><th>Days left</th></tr>
                  </thead>
                  <tbody>
                    {(tenantHealth?.expiringSoon || []).map((school) => (
                      <tr key={school.id}>
                        <td>{school.name}</td>
                        <td>{school.code}</td>
                        <td>{planLabel(school.planCode)}</td>
                        <td className="cell-muted">{formatDate(school.subscriptionExpiresAt)}</td>
                        <td>{daysLeft(school.subscriptionExpiresAt)}</td>
                      </tr>
                    ))}
                    {(!tenantHealth?.expiringSoon || tenantHealth.expiringSoon.length === 0) && (
                      <tr><td colSpan={5} className="cell-muted">No subscriptions expiring soon.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </PageCard.Body>
          </PageCard>

          <PageCard>
            <PageCard.Header>
              <h3>SMS usage per school</h3>
            </PageCard.Header>
            <PageCard.Body flush>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>Name</th><th>Code</th><th>Plan</th><th>Used</th><th>Allowance</th></tr>
                  </thead>
                  <tbody>
                    {(usage?.perSchoolUsage || []).map((school) => (
                      <tr key={school.id}>
                        <td>{school.name}</td>
                        <td>{school.code}</td>
                        <td>{planLabel(school.planCode)}</td>
                        <td>{school.smsUsedThisCycle}</td>
                        <td className="cell-muted">{school.smsAllowance ?? '—'}</td>
                      </tr>
                    ))}
                    {(!usage?.perSchoolUsage || usage.perSchoolUsage.length === 0) && (
                      <tr><td colSpan={5} className="cell-muted">No schools yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </PageCard.Body>
          </PageCard>

          <PageCard>
            <PageCard.Header>
              <h3>Recent payments</h3>
            </PageCard.Header>
            <PageCard.Body flush>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>School</th><th>Plan</th><th>Amount</th><th>Paid</th></tr>
                  </thead>
                  <tbody>
                    {(revenue?.recentPayments || []).map((payment) => (
                      <tr key={payment.id}>
                        <td>{payment.School?.name || '—'}</td>
                        <td>{planLabel(payment.planCode)}</td>
                        <td>{formatGHSWhole(toGHS(payment.amountPesewas))}</td>
                        <td className="cell-muted">{formatDate(payment.paidAt)}</td>
                      </tr>
                    ))}
                    {(!revenue?.recentPayments || revenue.recentPayments.length === 0) && (
                      <tr><td colSpan={4} className="cell-muted">No payments recorded yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </PageCard.Body>
          </PageCard>
        </>
      )}
    </div>
  );
}
