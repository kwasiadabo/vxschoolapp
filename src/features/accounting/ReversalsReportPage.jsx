import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList, Cell,
  AreaChart, Area,
} from 'recharts';
import { fetchReversalsReport } from './api';
import { generateAccountingReportPdf, formatAmount } from './reportPdf';
import { printReport, useClearPrintClassAfterPrint } from './usePrintDocument';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { exportRowsAsCsv } from '../../lib/exportCsv';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { useAuth } from '../../store/AuthContext';
import { useTheme } from '../../store/ThemeContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { ChevronIcon, UndoIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];

// Only source types ledgerPoster.js's reverseEntryFor/reverseEntryById are
// ever called for (see accounting/service.js#getReversalsReport) — the
// other SOURCE_TYPES on JournalEntry (payroll, fixed assets, etc.) have no
// reversal path yet, so they'd never appear here.
const REVERSAL_SOURCE_TYPES = [
  'BILL_PAYMENT', 'ADMISSION_PAYMENT', 'LEVY_PAYMENT', 'EXPENSE_APPROVAL', 'EXPENSE_PAYMENT',
  'TRANSPORT_INVOICE', 'TRANSPORT_PAYMENT', 'PETTY_CASH_DISBURSEMENT', 'MANUAL',
];

// Same validated palette + theme wiring as Payment/Bill analytics — reused
// verbatim per the dataviz skill: one system, not a new one per page.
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

function sourceLabel(sourceType) {
  return sourceType.replaceAll('_', ' ');
}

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

// The audit trail for every reversed transaction in the system — whichever
// module it came from (transport, fees, levies, expenses, petty cash, or a
// manual journal correction). Every row here is itself a JournalEntry, so
// "who/when/why" is never separately tracked — it's just this report's view
// of ledgerPoster.js's existing reversalOfEntryId chain.
export function ReversalsReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();
  const { theme } = useTheme();
  const categorical = CATEGORICAL[theme] || CATEGORICAL.light;
  const chrome = CHROME[theme] || CHROME.light;

  useClearPrintClassAfterPrint();

  const [range, setRange] = useState({ from: daysAgo(30), to: today() });
  const [sourceType, setSourceType] = useState('all');
  const [search, setSearch] = useState('');

  const { data: report, isLoading, isError, error } = useQuery({
    queryKey: ['reversals-report', range.from, range.to, sourceType],
    queryFn: () => fetchReversalsReport({
      from: range.from,
      to: range.to,
      sourceType: sourceType !== 'all' ? sourceType : undefined,
    }),
    enabled: !!range.from && !!range.to,
  });

  const rows = report?.rows || EMPTY_ARRAY;
  const s = report?.summary;

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => (
      r.entryNumber.toLowerCase().includes(q)
      || (r.reversedBy?.fullName || '').toLowerCase().includes(q)
      || (r.reversedBy?.email || '').toLowerCase().includes(q)
      || sourceLabel(r.sourceType).toLowerCase().includes(q)
      || (r.reason || '').toLowerCase().includes(q)
    ));
  }, [rows, search]);

  const sourceTypeData = useMemo(() => (s?.bySourceType || []).map((row) => ({
    name: sourceLabel(row.sourceType), amount: toGHS(row.amountPesewas), count: row.count,
  })), [s]);

  const userData = useMemo(() => (s?.byUser || []).map((row) => ({
    name: row.name, amount: toGHS(row.amountPesewas), count: row.count,
  })), [s]);

  const trendData = useMemo(() => (s?.trend || []).map((row) => ({
    date: formatDate(row.date), amount: toGHS(row.amountPesewas), count: row.count,
  })), [s]);

  const busiestSource = sourceTypeData.length > 0
    ? [...sourceTypeData].sort((a, b) => b.count - a.count)[0]
    : null;

  const handleExportCsv = () => exportRowsAsCsv({
    filename: 'reversals-report',
    columns: [
      { label: 'Date & time', accessor: (r) => formatDateTime(r.reversedAt) },
      { label: 'Entry #', accessor: (r) => r.entryNumber },
      { label: 'Source', accessor: (r) => sourceLabel(r.sourceType) },
      { label: 'Amount', accessor: (r) => (r.amountPesewas / 100).toFixed(2) },
      { label: 'Reversed by', accessor: (r) => r.reversedBy?.fullName || r.reversedBy?.email || 'Unknown' },
      { label: 'Reason', accessor: (r) => r.reason },
      { label: 'Original entry #', accessor: (r) => r.originalEntryNumber || '' },
      { label: 'Originally posted at', accessor: (r) => (r.originallyPostedAt ? formatDateTime(r.originallyPostedAt) : '') },
      { label: 'Originally posted by', accessor: (r) => r.originallyPostedBy?.fullName || r.originallyPostedBy?.email || '' },
    ],
    rows: filteredRows,
  });

  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async () => {
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateAccountingReportPdf({
        title: 'Reversals Report',
        schoolName: user?.schoolName,
        logoDataUrl,
        scopeLines: [
          `${formatDate(range.from)} – ${formatDate(range.to)}`,
          sourceType !== 'all' ? sourceLabel(sourceType) : 'All sources',
        ],
        summaryStats: [
          { label: 'Total reversals', value: String(s?.totalCount ?? 0) },
          { label: 'Total value reversed', value: formatAmount(s?.totalAmountPesewas ?? 0) },
          { label: 'Users involved', value: String(s?.uniqueUsers ?? 0) },
        ],
        sections: [{
          heading: 'Reversals',
          head: [['Date & time', 'Entry #', 'Source', 'Amount', 'Reversed by', 'Reason']],
          rows: filteredRows.map((r) => [
            formatDateTime(r.reversedAt), r.entryNumber, sourceLabel(r.sourceType), formatAmount(r.amountPesewas),
            r.reversedBy?.fullName || r.reversedBy?.email || 'Unknown', r.reason,
          ]),
        }],
        filenameParts: ['reversals-report'],
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    }
  };

  return (
    <div className="report-page-cards-blue">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><UndoIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Reversals Report</h2>
          <p className="page-subhead">
            Every reversed transaction across the system — fee, levy, transport, and expense payments,
            transport invoices, and manual journal corrections — with who reversed it, and when. Filter by source or
            date range, then export the results to CSV or PDF for an audit record.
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
        <div className="form-field">
          <label htmlFor="reversals-from">From</label>
          <DatePicker
            id="reversals-from"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="reversals-to">To</label>
          <DatePicker
            id="reversals-to"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="reversals-source">Source</label>
          <select id="reversals-source" value={sourceType} onChange={(e) => setSourceType(e.target.value)}>
            <option value="all">All sources</option>
            {REVERSAL_SOURCE_TYPES.map((st) => <option key={st} value={st}>{sourceLabel(st)}</option>)}
          </select>
        </div>
        <input
          type="text"
          className="filter-search"
          placeholder="Search by entry #, reversed by, or reason"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : isError ? (
        <p className="form-error">{getErrorMessage(error, 'Failed to load the reversals report.')}</p>
      ) : !s || s.totalCount === 0 ? (
        <p className="cell-muted">No reversals recorded for this period.</p>
      ) : (
        <>
          <div className="dashboard-grid">
            <div className="dashboard-card">
              <span className="dashboard-card-label">Total reversals</span>
              <p className="dashboard-card-main">{s.totalCount}</p>
              <p className="dashboard-card-meta">this period</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Total value reversed</span>
              <p className="dashboard-card-main">{formatGHSWhole(toGHS(s.totalAmountPesewas))}</p>
              <p className="dashboard-card-meta">this period</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Users involved</span>
              <p className="dashboard-card-main">{s.uniqueUsers}</p>
              <p className="dashboard-card-meta">distinct people reversing transactions</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Most-reversed source</span>
              <p className="dashboard-card-main">{busiestSource?.name || '—'}</p>
              <p className="dashboard-card-meta">{busiestSource ? `${busiestSource.count} reversal${busiestSource.count === 1 ? '' : 's'}` : ''}</p>
            </div>
          </div>

          <div className="chart-grid">
            <div className="chart-card">
              <h3>Reversed value by source</h3>
              <ResponsiveContainer width="100%" height={Math.max(180, sourceTypeData.length * 46)}>
                <BarChart data={sourceTypeData} layout="vertical" margin={{ left: 8, right: 40 }}>
                  <CartesianGrid horizontal={false} stroke={chrome.grid} />
                  <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fill: chrome.tick, fontSize: 12 }} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                  <Bar dataKey="amount" name="Amount" radius={[0, 4, 4, 0]}>
                    {sourceTypeData.map((entry, i) => (
                      <Cell key={entry.name} fill={categorical[i % categorical.length]} />
                    ))}
                    <LabelList dataKey="amount" position="right" formatter={(v) => v.toLocaleString()} fill={chrome.tick} fontSize={11} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card">
              <h3>Reversals by user</h3>
              <ResponsiveContainer width="100%" height={Math.max(180, userData.length * 46)}>
                <BarChart data={userData} layout="vertical" margin={{ left: 8, right: 40 }}>
                  <CartesianGrid horizontal={false} stroke={chrome.grid} />
                  <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} tickFormatter={(v) => v.toLocaleString()} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fill: chrome.tick, fontSize: 12 }} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                  <Bar dataKey="amount" name="Amount" fill={categorical[0]} radius={[0, 4, 4, 0]}>
                    <LabelList dataKey="amount" position="right" formatter={(v) => v.toLocaleString()} fill={chrome.tick} fontSize={11} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <table className="chart-data-table">
                <thead><tr><th>User</th><th>Amount</th><th>Reversals</th></tr></thead>
                <tbody>
                  {userData.map((u) => (
                    <tr key={u.name}><td>{u.name}</td><td>{formatGHSWhole(u.amount)}</td><td>{u.count}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="chart-card chart-card-wide">
              <h3>Reversals over time</h3>
              {trendData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={trendData} margin={{ left: 8, right: 16, top: 8 }}>
                    <defs>
                      <linearGradient id="reversalsTrendFill" x1="0" y1="0" x2="0" y2="1">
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
                      name="Reversed"
                      stroke={categorical[0]}
                      strokeWidth={2}
                      fill="url(#reversalsTrendFill)"
                      dot={{ r: 3, fill: categorical[0] }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="report-preview-toolbar">
            <p className="cell-muted">
              {filteredRows.length} reversal{filteredRows.length === 1 ? '' : 's'}
              {filteredRows.length !== rows.length ? ` (of ${rows.length})` : ''}
            </p>
            <div className="row-actions">
              <button type="button" onClick={printReport}>Print</button>
              <button type="button" onClick={handleExportCsv}>Export CSV</button>
              <button type="button" onClick={handleDownload}>Download PDF</button>
            </div>
          </div>

          <div className="report-print-area">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th><th>Date &amp; time</th><th>Entry #</th><th>Source</th>
                    <th className="cell-amount">Amount</th><th>Reversed by</th><th>Reason</th><th>Originally posted</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((r, index) => (
                    <tr key={r.journalEntryId}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{formatDateTime(r.reversedAt)}</td>
                      <td>{r.entryNumber}</td>
                      <td className="cell-muted">{sourceLabel(r.sourceType)}</td>
                      <td className="cell-amount">{formatGHS(r.amountPesewas)}</td>
                      <td>{r.reversedBy?.fullName || r.reversedBy?.email || 'Unknown'}</td>
                      <td className="cell-muted">{r.reason}</td>
                      <td className="cell-muted">
                        {r.originalEntryNumber || '—'}
                        {r.originallyPostedBy && (
                          <>
                            {' '}by {r.originallyPostedBy.fullName || r.originallyPostedBy.email}
                          </>
                        )}
                        {r.originallyPostedAt && <> · {formatDateTime(r.originallyPostedAt)}</>}
                      </td>
                    </tr>
                  ))}
                  {filteredRows.length === 0 && (
                    <tr>
                      <td colSpan={8} className="cell-muted">No reversals match this filter.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
