import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList, Cell, AreaChart, Area, Legend,
} from 'recharts';
import { fetchInventoryAnalytics } from './api';
import { generateInventoryAnalyticsPdf } from './inventoryAnalyticsPdf';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { formatDate } from '../../lib/formatDate';
import { useTheme } from '../../store/ThemeContext';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { DatePicker } from '../../components/DatePicker';
import { ChevronIcon, GaugeIcon } from '../../app/AppLayout';

// Same validated palette + theme wiring as Expense/Payment/Bill analytics —
// reused verbatim rather than re-picked, per the dataviz skill.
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

// Same print mechanism as expenses/ExpenseReportPage.jsx — reveals
// .report-print-area via the shared "printing-document" body class. The
// charts print natively as the SVGs recharts already rendered; "Download
// PDF" covers the same numbers as flattened tables (see
// inventoryAnalyticsPdf.js — no canvas-capture dependency in this app).
function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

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

// Mirrors expenses/ExpenseAnalyticsPage.jsx's shape (date-range picker,
// dashboard-grid summary cards, chart-grid of recharts panels), adapted for
// quantities instead of pesewas and with an always-on low-stock panel that
// isn't scoped to the date range — a store needs today's reorder list, not
// what was low during some past window.
export function InventoryAnalyticsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { theme } = useTheme();
  const { user } = useAuth();
  const toast = useToast();
  const categorical = CATEGORICAL[theme] || CATEGORICAL.light;
  const chrome = CHROME[theme] || CHROME.light;

  const [range, setRange] = useState({ from: daysAgo(30), to: today() });
  const [exporting, setExporting] = useState(false);

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['inventory-analytics', range.from, range.to],
    queryFn: () => fetchInventoryAnalytics({ from: range.from, to: range.to }),
    enabled: !!range.from && !!range.to,
  });

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const statusData = useMemo(() => (analytics?.byStatus || []).map((s) => ({
    name: s.label, count: s.count,
  })), [analytics]);

  const requestedItemData = useMemo(() => (analytics?.byRequestedItem || []).map((i) => ({
    name: i.name, quantity: i.quantity, count: i.count,
  })), [analytics]);

  const categoryData = useMemo(() => (analytics?.byCategory || []).map((c) => ({
    name: c.label, issued: c.issuedQty, restocked: c.restockedQty,
  })), [analytics]);

  const trendData = useMemo(() => (analytics?.trend || []).map((t) => ({
    date: formatDate(t.date), issued: t.issuedQty, restocked: t.restockedQty,
    cumulativeIssued: t.cumulativeIssuedQty, cumulativeRestocked: t.cumulativeRestockedQty,
  })), [analytics]);

  const lowStock = analytics?.lowStockItems || [];
  const s = analytics?.summary;

  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateInventoryAnalyticsPdf({
        analytics, schoolName: user?.schoolName, logoDataUrl, from: range.from, to: range.to,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><GaugeIcon /></span>
        <div className="page-header-text">
          <h2>Inventory Analytics</h2>
          <p className="page-subhead">
            What&apos;s running low right now, plus request volume and stock movement over a selected date range. Use
            this to decide what to reorder before it runs out completely.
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
          <label htmlFor="inventory-analytics-from">From</label>
          <DatePicker
            id="inventory-analytics-from"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="inventory-analytics-to">To</label>
          <DatePicker
            id="inventory-analytics-to"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </div>
      </div>

      <div className="report-preview-toolbar">
        <p className="cell-muted">{range.from} – {range.to}</p>
        <div className="row-actions">
          <button type="button" onClick={printReport} disabled={isLoading || !analytics}>Print</button>
          <button type="button" onClick={handleDownload} disabled={exporting || isLoading || !analytics}>
            {exporting ? 'Preparing PDF…' : 'Download PDF'}
          </button>
        </div>
      </div>

      <div className="report-print-area">
        <div className="chart-card" style={{ marginBottom: 24 }}>
          <h3>Low stock — reorder soon</h3>
          {lowStock.length === 0 ? (
            <p className="cell-muted">No items are at or below their reorder level.</p>
          ) : (
            <table className="chart-data-table">
              <thead><tr><th>Item</th><th>Category</th><th>In stock</th><th>Reorder level</th></tr></thead>
              <tbody>
                {lowStock.map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td className="cell-muted">{item.category}</td>
                    <td>
                      {item.currentStockQty} {item.unit}
                      <span className="badge badge-status-withdrawn" style={{ marginLeft: 8 }}>Low</span>
                    </td>
                    <td className="cell-muted">{item.reorderLevel} {item.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {isLoading ? (
          <p>Loading…</p>
        ) : !analytics || (s.totalRequests === 0 && s.totalIssuedQty === 0 && s.totalRestockedQty === 0) ? (
          <p className="cell-muted">No inventory requests or stock movements recorded for this period.</p>
        ) : (
          <>
            <div className="dashboard-grid">
              <div className="dashboard-card">
                <span className="dashboard-card-label">Requests</span>
                <p className="dashboard-card-main">{s.totalRequests}</p>
                <p className="dashboard-card-meta">{s.pendingRequests} pending</p>
              </div>
              <div className="dashboard-card">
                <span className="dashboard-card-label">Issued</span>
                <p className="dashboard-card-main">{s.totalIssuedQty.toLocaleString()}</p>
                <p className="dashboard-card-meta">units this period</p>
              </div>
              <div className="dashboard-card">
                <span className="dashboard-card-label">Restocked</span>
                <p className="dashboard-card-main">{s.totalRestockedQty.toLocaleString()}</p>
                <p className="dashboard-card-meta">units this period</p>
              </div>
              <div className="dashboard-card">
                <span className="dashboard-card-label">Low stock</span>
                <p className="dashboard-card-main">{s.lowStockCount}</p>
                <p className="dashboard-card-meta">of {s.totalItems} items</p>
              </div>
            </div>

            <div className="chart-grid">
              <div className="chart-card">
                <h3>Requests by status</h3>
                {statusData.length === 0 ? <p className="cell-muted">No data.</p> : (
                  <ResponsiveContainer width="100%" height={Math.max(180, statusData.length * 46)}>
                    <BarChart data={statusData} layout="vertical" margin={{ left: 8, right: 40 }}>
                      <CartesianGrid horizontal={false} stroke={chrome.grid} />
                      <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} allowDecimals={false} />
                      <YAxis type="category" dataKey="name" width={100} tick={{ fill: chrome.tick, fontSize: 12 }} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                      <Bar dataKey="count" name="Requests" radius={[0, 4, 4, 0]}>
                        {statusData.map((entry, i) => (
                          <Cell key={entry.name} fill={categorical[i % categorical.length]} />
                        ))}
                        <LabelList dataKey="count" position="right" fill={chrome.tick} fontSize={11} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div className="chart-card chart-card-wide">
                <h3>Most requested items</h3>
                {requestedItemData.length === 0 ? <p className="cell-muted">No data.</p> : (
                  <>
                    <ResponsiveContainer width="100%" height={Math.max(220, requestedItemData.length * 34)}>
                      <BarChart data={requestedItemData} layout="vertical" margin={{ left: 8, right: 40 }}>
                        <CartesianGrid horizontal={false} stroke={chrome.grid} />
                        <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} allowDecimals={false} />
                        <YAxis type="category" dataKey="name" width={140} tick={{ fill: chrome.tick, fontSize: 12 }} />
                        <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                        <Bar dataKey="quantity" name="Quantity requested" fill={categorical[0]} radius={[0, 4, 4, 0]}>
                          <LabelList dataKey="quantity" position="right" fill={chrome.tick} fontSize={11} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                    <table className="chart-data-table">
                      <thead><tr><th>Item</th><th>Quantity requested</th><th>Requests</th></tr></thead>
                      <tbody>
                        {requestedItemData.map((i) => (
                          <tr key={i.name}><td>{i.name}</td><td>{i.quantity.toLocaleString()}</td><td>{i.count}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}
              </div>

              <div className="chart-card chart-card-wide">
                <h3>Issued vs restocked by category</h3>
                {categoryData.length === 0 ? <p className="cell-muted">No data.</p> : (
                  <ResponsiveContainer width="100%" height={Math.max(200, categoryData.length * 60)}>
                    <BarChart data={categoryData} layout="vertical" margin={{ left: 8, right: 40 }}>
                      <CartesianGrid horizontal={false} stroke={chrome.grid} />
                      <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} allowDecimals={false} />
                      <YAxis type="category" dataKey="name" width={100} tick={{ fill: chrome.tick, fontSize: 12 }} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                      <Legend />
                      <Bar dataKey="issued" name="Issued" fill={categorical[5]} radius={[0, 4, 4, 0]} />
                      <Bar dataKey="restocked" name="Restocked" fill={categorical[1]} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div className="chart-card">
                <h3>Cumulative stock movement</h3>
                {trendData.length === 0 ? (
                  <p className="cell-muted">No movements recorded yet in this period.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart data={trendData} margin={{ left: 8, right: 16, top: 8 }}>
                      <defs>
                        <linearGradient id="inventoryIssuedFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={categorical[5]} stopOpacity={0.35} />
                          <stop offset="100%" stopColor={categorical[5]} stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="inventoryRestockedFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={categorical[1]} stopOpacity={0.35} />
                          <stop offset="100%" stopColor={categorical[1]} stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid vertical={false} stroke={chrome.grid} />
                      <XAxis dataKey="date" tick={{ fill: chrome.tick, fontSize: 11 }} />
                      <YAxis tick={{ fill: chrome.tick, fontSize: 12 }} allowDecimals={false} />
                      <Tooltip content={<ChartTooltip />} />
                      <Legend />
                      <Area
                        type="monotone"
                        dataKey="cumulativeIssued"
                        name="Cumulative issued"
                        stroke={categorical[5]}
                        strokeWidth={2}
                        fill="url(#inventoryIssuedFill)"
                        dot={{ r: 3, fill: categorical[5] }}
                      />
                      <Area
                        type="monotone"
                        dataKey="cumulativeRestocked"
                        name="Cumulative restocked"
                        stroke={categorical[1]}
                        strokeWidth={2}
                        fill="url(#inventoryRestockedFill)"
                        dot={{ r: 3, fill: categorical[1] }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div className="chart-card">
                <h3>Daily issued vs restocked</h3>
                {trendData.length === 0 ? <p className="cell-muted">No data.</p> : (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={trendData} margin={{
                      left: 8, right: 16, top: 8, bottom: 0,
                    }}
                    >
                      <CartesianGrid vertical={false} stroke={chrome.grid} />
                      <XAxis dataKey="date" tick={{ fill: chrome.tick, fontSize: 11 }} />
                      <YAxis tick={{ fill: chrome.tick, fontSize: 12 }} allowDecimals={false} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                      <Legend />
                      <Bar dataKey="issued" name="Issued" fill={categorical[5]} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="restocked" name="Restocked" fill={categorical[1]} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
