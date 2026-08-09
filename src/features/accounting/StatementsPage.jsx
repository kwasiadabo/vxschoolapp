import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  fetchTrialBalance, fetchIncomeStatement, fetchBalanceSheet, fetchCashFlowStatement, fetchGeneralLedger, fetchAccounts,
} from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { getErrorMessage } from '../../lib/errorMessage';
import { exportRowsAsCsv } from '../../lib/exportCsv';
import { generateAccountingReportPdf, formatAmount } from './reportPdf';
import { printReport, useClearPrintClassAfterPrint } from './usePrintDocument';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { ChevronIcon, MoneyDocIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];

const TABS = [
  { key: 'general-ledger', label: 'General Ledger' },
  { key: 'trial-balance', label: 'Trial Balance' },
  { key: 'income-statement', label: 'Income Statement' },
  { key: 'balance-sheet', label: 'Balance Sheet' },
  { key: 'cash-flow', label: 'Cash Flow Statement' },
];

// A failed request must never fall through to `data.rows.map(...)` with
// `data` still undefined — that throws, and with no error boundary
// anywhere in this app, an uncaught render error blanks the entire page
// (see the "financial statement page goes blank" report). Every table
// below checks `isError` before touching `data`.
function QueryError({ error }) {
  return <p className="form-error">{getErrorMessage(error, 'Failed to load this statement.')}</p>;
}

// Every statement shares the same "Print / Download PDF / Export CSV"
// actions — the export handlers themselves are report-specific (each
// statement has a different shape), so this just renders the row of
// buttons and calls whichever handlers its caller wired up.
function ReportToolbar({ onDownload, onExportCsv, exporting }) {
  useClearPrintClassAfterPrint();
  return (
    <div className="report-preview-toolbar">
      <span />
      <div className="row-actions">
        <button type="button" onClick={printReport}>Print</button>
        <button type="button" onClick={onExportCsv}>Export CSV</button>
        <button type="button" onClick={onDownload} disabled={exporting}>
          {exporting ? 'Preparing PDF…' : 'Download PDF'}
        </button>
      </div>
    </div>
  );
}

function ReportDocumentHeader({ schoolName, title, scopeLine }) {
  return (
    <div className="report-document-header">
      <div>
        <p className="report-document-school">{schoolName || 'School'}</p>
        <h3 className="report-document-title">{title}</h3>
        {scopeLine && <p className="report-document-scope">{scopeLine}</p>}
      </div>
    </div>
  );
}

function useReportExport() {
  const { user } = useAuth();
  const toast = useToast();
  const [exporting, setExporting] = useState(false);
  const logoUrl = user?.schoolLogoUrl || null;

  const download = async (buildPdf) => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      buildPdf({ schoolName: user?.schoolName, logoDataUrl });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExporting(false);
    }
  };

  return { download, exporting, schoolName: user?.schoolName };
}

// Pick any account from the Chart of Accounts and see every line posted to
// it, in date order, with a running balance — the drill-down behind every
// other statement's summary figures. The same view CashAccountStatementPage
// shows for one cash account, generalized to any account in the ledger.
function GeneralLedgerTable({ from, to }) {
  const [accountId, setAccountId] = useState('');
  const { data: accounts = EMPTY_ARRAY } = useQuery({ queryKey: ['accounts'], queryFn: () => fetchAccounts() });
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['general-ledger', accountId, from, to],
    queryFn: () => fetchGeneralLedger(accountId, { from: from || undefined, to: to || undefined }),
    enabled: !!accountId,
  });
  const { download, exporting, schoolName } = useReportExport();

  const scopeLine = from || to ? `${from || 'inception'} – ${to || 'today'}` : 'All time';

  const handleExportCsv = () => exportRowsAsCsv({
    filename: `general-ledger-${data.account.code}`,
    columns: [
      { label: 'Date', accessor: (r) => r.entryDate },
      { label: 'Entry #', accessor: (r) => r.entryNumber },
      { label: 'Description', accessor: (r) => r.description },
      { label: 'Source', accessor: (r) => r.sourceType },
      { label: 'Debit (GHS)', accessor: (r) => (r.debitPesewas / 100).toFixed(2) },
      { label: 'Credit (GHS)', accessor: (r) => (r.creditPesewas / 100).toFixed(2) },
      { label: 'Running balance (GHS)', accessor: (r) => (r.runningBalancePesewas / 100).toFixed(2) },
    ],
    rows: data.lines,
  });

  const handleDownload = () => download(({ schoolName: name, logoDataUrl }) => generateAccountingReportPdf({
    title: `General Ledger — ${data.account.code} ${data.account.name}`,
    schoolName: name,
    logoDataUrl,
    scopeLines: [scopeLine],
    summaryStats: [
      { label: 'Opening balance', value: formatAmount(data.openingBalancePesewas) },
      { label: 'Closing balance', value: formatAmount(data.closingBalancePesewas) },
    ],
    sections: [{
      head: [['Date', 'Entry #', 'Description', 'Debit', 'Credit', 'Balance']],
      rows: data.lines.map((l) => [
        l.entryDate, l.entryNumber, l.description,
        l.debitPesewas ? formatAmount(l.debitPesewas) : '',
        l.creditPesewas ? formatAmount(l.creditPesewas) : '',
        formatAmount(l.runningBalancePesewas),
      ]),
      columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
    }],
    filenameParts: ['general-ledger', data.account.code],
  }));

  return (
    <>
      <div className="form-field">
        <label htmlFor="gl-account">Account</label>
        <select id="gl-account" className="account-select" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
          <option value="">Select an account…</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
        </select>
      </div>

      {!accountId ? (
        <p className="cell-muted">Select an account to see its ledger.</p>
      ) : isLoading ? (
        <p>Loading…</p>
      ) : isError ? (
        <QueryError error={error} />
      ) : (
        <>
          <ReportToolbar onDownload={handleDownload} onExportCsv={handleExportCsv} exporting={exporting} />
          <div className="report-print-area">
            <div className="report-document">
              <ReportDocumentHeader schoolName={schoolName} title={`General Ledger — ${data.account.code} ${data.account.name}`} scopeLine={scopeLine} />
              <div className="report-summary-grid">
                <div className="report-stat">
                  <span className="report-stat-label">Opening balance</span>
                  <span className="report-stat-value">{formatGHS(data.openingBalancePesewas)}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Closing balance</span>
                  <span className="report-stat-value">{formatGHS(data.closingBalancePesewas)}</span>
                </div>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>#</th><th>Date</th><th>Entry #</th><th>Description</th><th className="cell-amount">Debit</th><th className="cell-amount">Credit</th><th className="cell-amount">Balance</th></tr>
                  </thead>
                  <tbody>
                    {data.lines.map((line, index) => (
                      <tr key={line.id}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>{formatDate(line.entryDate)}</td>
                        <td>{line.entryNumber}</td>
                        <td>{line.description}</td>
                        <td className="cell-amount">{line.debitPesewas ? formatGHS(line.debitPesewas) : ''}</td>
                        <td className="cell-amount">{line.creditPesewas ? formatGHS(line.creditPesewas) : ''}</td>
                        <td className="cell-amount">{formatGHS(line.runningBalancePesewas)}</td>
                      </tr>
                    ))}
                    {data.lines.length === 0 && (
                      <tr><td colSpan={7} className="cell-muted">No activity in this period.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="report-document-footer">
                <span>Generated {formatDateTime(new Date())}</span>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}

function TrialBalanceTable({ asOf }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['trial-balance', asOf],
    queryFn: () => fetchTrialBalance({ asOf: asOf || undefined }),
  });
  const { download, exporting, schoolName } = useReportExport();

  if (isLoading) return <p>Loading…</p>;
  if (isError) return <QueryError error={error} />;

  const scopeLine = asOf ? `As of ${asOf}` : 'As of today';

  const handleExportCsv = () => exportRowsAsCsv({
    filename: `trial-balance-${asOf || 'today'}`,
    columns: [
      { label: 'Code', accessor: (r) => r.code },
      { label: 'Account', accessor: (r) => r.name },
      { label: 'Debit (GHS)', accessor: (r) => (r.debitBalancePesewas / 100).toFixed(2) },
      { label: 'Credit (GHS)', accessor: (r) => (r.creditBalancePesewas / 100).toFixed(2) },
    ],
    rows: data.rows,
  });

  const handleDownload = () => download(({ schoolName: name, logoDataUrl }) => generateAccountingReportPdf({
    title: 'Trial Balance',
    schoolName: name,
    logoDataUrl,
    scopeLines: [scopeLine],
    sections: [{
      head: [['Code', 'Account', 'Debit', 'Credit']],
      rows: data.rows.map((r) => [
        r.code, r.name,
        r.debitBalancePesewas ? formatAmount(r.debitBalancePesewas) : '',
        r.creditBalancePesewas ? formatAmount(r.creditBalancePesewas) : '',
      ]).concat([['', 'Total', formatAmount(data.totalDebitBalancePesewas), formatAmount(data.totalCreditBalancePesewas)]]),
      columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' } },
    }],
    filenameParts: ['trial-balance', asOf],
  }));

  return (
    <>
      <ReportToolbar onDownload={handleDownload} onExportCsv={handleExportCsv} exporting={exporting} />
      <div className="report-print-area">
        <div className="report-document">
          <ReportDocumentHeader schoolName={schoolName} title="Trial Balance" scopeLine={scopeLine} />
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>#</th><th>Code</th><th>Account</th><th className="cell-amount">Debit</th><th className="cell-amount">Credit</th></tr>
              </thead>
              <tbody>
                {data.rows.map((row, index) => (
                  <tr key={row.accountId}>
                    <td className="cell-muted">{index + 1}</td>
                    <td>{row.code}</td>
                    <td>{row.name}</td>
                    <td className="cell-amount">{row.debitBalancePesewas ? formatGHS(row.debitBalancePesewas) : ''}</td>
                    <td className="cell-amount">{row.creditBalancePesewas ? formatGHS(row.creditBalancePesewas) : ''}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td></td>
                  <td colSpan={2}>Total</td>
                  <td className="cell-amount">{formatGHS(data.totalDebitBalancePesewas)}</td>
                  <td className="cell-amount">{formatGHS(data.totalCreditBalancePesewas)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="report-document-footer">
            <span>Generated {formatDateTime(new Date())}</span>
          </div>
        </div>
      </div>
    </>
  );
}

function IncomeStatementTable({ from, to }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['income-statement', from, to],
    queryFn: () => fetchIncomeStatement({ from: from || undefined, to: to || undefined }),
  });
  const { download, exporting, schoolName } = useReportExport();

  if (isLoading) return <p>Loading…</p>;
  if (isError) return <QueryError error={error} />;

  const scopeLine = `${from || 'inception'} – ${to || 'today'}`;
  const isSurplus = data.netSurplusPesewas >= 0;

  const handleExportCsv = () => exportRowsAsCsv({
    filename: `income-statement-${from || 'all'}-to-${to || 'today'}`,
    columns: [
      { label: 'Section', accessor: (r) => r.section },
      { label: 'Account', accessor: (r) => r.name },
      { label: 'Amount (GHS)', accessor: (r) => (r.amountPesewas / 100).toFixed(2) },
    ],
    rows: [
      ...data.income.map((r) => ({ ...r, section: 'Income' })),
      ...data.expenses.map((r) => ({ ...r, section: 'Expenses' })),
      { section: '', name: 'Net Surplus/(Deficit)', amountPesewas: data.netSurplusPesewas },
    ],
  });

  const handleDownload = () => download(({ schoolName: name, logoDataUrl }) => generateAccountingReportPdf({
    title: 'Income Statement',
    schoolName: name,
    logoDataUrl,
    scopeLines: [scopeLine],
    summaryStats: [
      { label: 'Total Income', value: formatAmount(data.totalIncomePesewas) },
      { label: 'Total Expenses', value: formatAmount(data.totalExpensePesewas) },
      { label: isSurplus ? 'Net Surplus' : 'Net Deficit', value: formatAmount(Math.abs(data.netSurplusPesewas)) },
    ],
    sections: [
      {
        heading: 'Income',
        head: [['Account', 'Amount']],
        rows: data.income.map((r) => [r.name, formatAmount(r.amountPesewas)])
          .concat([['Total Income', formatAmount(data.totalIncomePesewas)]]),
        columnStyles: { 1: { halign: 'right' } },
      },
      {
        heading: 'Expenses',
        head: [['Account', 'Amount']],
        rows: data.expenses.map((r) => [r.name, formatAmount(r.amountPesewas)])
          .concat([['Total Expenses', formatAmount(data.totalExpensePesewas)]]),
        columnStyles: { 1: { halign: 'right' } },
      },
    ],
    filenameParts: ['income-statement', from, to],
  }));

  return (
    <>
      <ReportToolbar onDownload={handleDownload} onExportCsv={handleExportCsv} exporting={exporting} />
      <div className="report-print-area">
        <div className="report-document">
          <ReportDocumentHeader schoolName={schoolName} title="Income Statement" scopeLine={scopeLine} />

          <div className="ledger-section ledger-section-flush">
            <h4>Income</h4>
            <div className="table-scroll">
              <table>
                <tbody>
                  {data.income.map((row) => (
                    <tr key={row.accountId}><td>{row.name}</td><td className="cell-amount">{formatGHS(row.amountPesewas)}</td></tr>
                  ))}
                  <tr className="totals-row"><td>Total Income</td><td className="cell-amount">{formatGHS(data.totalIncomePesewas)}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="ledger-section ledger-section-flush">
            <h4>Expenses</h4>
            <div className="table-scroll">
              <table>
                <tbody>
                  {data.expenses.map((row) => (
                    <tr key={row.accountId}><td>{row.name}</td><td className="cell-amount">{formatGHS(row.amountPesewas)}</td></tr>
                  ))}
                  <tr className="totals-row"><td>Total Expenses</td><td className="cell-amount">{formatGHS(data.totalExpensePesewas)}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="ledger-balance">
            <span>Net {isSurplus ? 'Surplus' : 'Deficit'}</span>
            <span className={`ledger-balance-amount ${isSurplus ? 'amount-positive' : 'amount-negative'}`}>
              {formatGHS(Math.abs(data.netSurplusPesewas))}
            </span>
          </div>
          <div className="report-document-footer">
            <span>Generated {formatDateTime(new Date())}</span>
          </div>
        </div>
      </div>
    </>
  );
}

function BalanceSheetTable({ asOf }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['balance-sheet', asOf],
    queryFn: () => fetchBalanceSheet({ asOf: asOf || undefined }),
  });
  const { download, exporting, schoolName } = useReportExport();

  if (isLoading) return <p>Loading…</p>;
  if (isError) return <QueryError error={error} />;

  const scopeLine = asOf ? `As of ${asOf}` : 'As of today';
  const balanced = data.totalAssetsPesewas === data.totalLiabilitiesAndEquityPesewas;

  const handleExportCsv = () => exportRowsAsCsv({
    filename: `balance-sheet-${asOf || 'today'}`,
    columns: [
      { label: 'Section', accessor: (r) => r.section },
      { label: 'Account', accessor: (r) => r.name },
      { label: 'Amount (GHS)', accessor: (r) => (r.amountPesewas / 100).toFixed(2) },
    ],
    rows: [
      ...data.assets.map((r) => ({ ...r, section: 'Assets' })),
      ...data.liabilities.map((r) => ({ ...r, section: 'Liabilities' })),
      ...data.equity.map((r) => ({ ...r, section: 'Equity' })),
      { section: 'Equity', name: 'Current period net surplus (unclosed)', amountPesewas: data.currentPeriodNetSurplusPesewas },
    ],
  });

  const handleDownload = () => download(({ schoolName: name, logoDataUrl }) => generateAccountingReportPdf({
    title: 'Balance Sheet',
    schoolName: name,
    logoDataUrl,
    scopeLines: [scopeLine],
    sections: [
      {
        heading: 'Assets',
        head: [['Account', 'Amount']],
        rows: data.assets.map((r) => [r.name, formatAmount(r.amountPesewas)])
          .concat([['Total Assets', formatAmount(data.totalAssetsPesewas)]]),
        columnStyles: { 1: { halign: 'right' } },
      },
      {
        heading: 'Liabilities',
        head: [['Account', 'Amount']],
        rows: data.liabilities.map((r) => [r.name, formatAmount(r.amountPesewas)])
          .concat([['Total Liabilities', formatAmount(data.totalLiabilitiesPesewas)]]),
        columnStyles: { 1: { halign: 'right' } },
      },
      {
        heading: 'Equity',
        head: [['Account', 'Amount']],
        rows: data.equity.map((r) => [r.name, formatAmount(r.amountPesewas)])
          .concat([
            ['Current period net surplus (unclosed)', formatAmount(data.currentPeriodNetSurplusPesewas)],
            ['Total Equity', formatAmount(data.totalEquityPesewas)],
          ]),
        columnStyles: { 1: { halign: 'right' } },
      },
    ],
    filenameParts: ['balance-sheet', asOf],
  }));

  return (
    <>
      <ReportToolbar onDownload={handleDownload} onExportCsv={handleExportCsv} exporting={exporting} />
      <div className="report-print-area">
        <div className="report-document">
          <ReportDocumentHeader schoolName={schoolName} title="Balance Sheet" scopeLine={scopeLine} />

          <div className="ledger-section ledger-section-flush">
            <h4>Assets</h4>
            <div className="table-scroll">
              <table>
                <tbody>
                  {data.assets.map((row) => (
                    <tr key={row.accountId}>
                      <td>{row.name}</td>
                      <td className={`cell-amount ${row.isContra ? 'amount-negative' : ''}`}>{formatGHS(row.amountPesewas)}</td>
                    </tr>
                  ))}
                  <tr className="totals-row"><td>Total Assets</td><td className="cell-amount">{formatGHS(data.totalAssetsPesewas)}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="ledger-section ledger-section-flush">
            <h4>Liabilities</h4>
            <div className="table-scroll">
              <table>
                <tbody>
                  {data.liabilities.map((row) => (
                    <tr key={row.accountId}><td>{row.name}</td><td className="cell-amount">{formatGHS(row.amountPesewas)}</td></tr>
                  ))}
                  <tr className="totals-row"><td>Total Liabilities</td><td className="cell-amount">{formatGHS(data.totalLiabilitiesPesewas)}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="ledger-section ledger-section-flush">
            <h4>Equity</h4>
            <div className="table-scroll">
              <table>
                <tbody>
                  {data.equity.map((row) => (
                    <tr key={row.accountId}><td>{row.name}</td><td className="cell-amount">{formatGHS(row.amountPesewas)}</td></tr>
                  ))}
                  <tr><td className="cell-muted">Current period net surplus (unclosed)</td><td className="cell-amount cell-muted">{formatGHS(data.currentPeriodNetSurplusPesewas)}</td></tr>
                  <tr className="totals-row"><td>Total Equity</td><td className="cell-amount">{formatGHS(data.totalEquityPesewas)}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <p className={balanced ? 'cell-muted' : 'form-error'}>
            Total Liabilities + Equity: {formatGHS(data.totalLiabilitiesAndEquityPesewas)}
            {balanced ? ' — balances with Total Assets above.' : ' — does not match Total Assets above.'}
          </p>
          <div className="report-document-footer">
            <span>Generated {formatDateTime(new Date())}</span>
          </div>
        </div>
      </div>
    </>
  );
}

function CashFlowTable({ from, to }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['cash-flow-statement', from, to],
    queryFn: () => fetchCashFlowStatement({ from: from || undefined, to: to || undefined }),
  });
  const { download, exporting, schoolName } = useReportExport();

  if (isLoading) return <p>Loading…</p>;
  if (isError) return <QueryError error={error} />;

  const scopeLine = `${from || 'inception'} – ${to || 'today'}`;
  const rows = [
    { label: 'Operating activities', amountPesewas: data.operatingActivitiesPesewas },
    { label: 'Investing activities', amountPesewas: data.investingActivitiesPesewas },
    { label: 'Financing activities', amountPesewas: data.financingActivitiesPesewas },
    { label: 'Other', amountPesewas: data.otherActivitiesPesewas },
  ];

  const handleExportCsv = () => exportRowsAsCsv({
    filename: `cash-flow-statement-${from || 'all'}-to-${to || 'today'}`,
    columns: [
      { label: 'Line', accessor: (r) => r.label },
      { label: 'Amount (GHS)', accessor: (r) => (r.amountPesewas / 100).toFixed(2) },
    ],
    rows: [
      ...rows,
      { label: 'Net change in cash', amountPesewas: data.netChangeInCashPesewas },
      { label: 'Opening cash', amountPesewas: data.openingCashPesewas },
      { label: 'Closing cash', amountPesewas: data.closingCashPesewas },
    ],
  });

  const handleDownload = () => download(({ schoolName: name, logoDataUrl }) => generateAccountingReportPdf({
    title: 'Cash Flow Statement',
    schoolName: name,
    logoDataUrl,
    scopeLines: [scopeLine],
    sections: [{
      head: [['Line', 'Amount']],
      rows: [
        ...rows.map((r) => [r.label, formatAmount(r.amountPesewas)]),
        ['Net change in cash', formatAmount(data.netChangeInCashPesewas)],
        ['Opening cash', formatAmount(data.openingCashPesewas)],
        ['Closing cash', formatAmount(data.closingCashPesewas)],
      ],
      columnStyles: { 1: { halign: 'right' } },
    }],
    filenameParts: ['cash-flow-statement', from, to],
  }));

  return (
    <>
      <ReportToolbar onDownload={handleDownload} onExportCsv={handleExportCsv} exporting={exporting} />
      <div className="report-print-area">
        <div className="report-document">
          <ReportDocumentHeader schoolName={schoolName} title="Cash Flow Statement" scopeLine={scopeLine} />
          <div className="table-scroll">
            <table>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label}><td>{row.label}</td><td className="cell-amount">{formatGHS(row.amountPesewas)}</td></tr>
                ))}
                <tr className="totals-row">
                  <td>Net change in cash</td>
                  <td className={`cell-amount ${data.netChangeInCashPesewas >= 0 ? 'amount-positive' : 'amount-negative'}`}>
                    {formatGHS(data.netChangeInCashPesewas)}
                  </td>
                </tr>
                <tr><td>Opening cash</td><td className="cell-amount">{formatGHS(data.openingCashPesewas)}</td></tr>
                <tr className="totals-row"><td>Closing cash</td><td className="cell-amount">{formatGHS(data.closingCashPesewas)}</td></tr>
              </tbody>
            </table>
          </div>
          <div className="report-document-footer">
            <span>Generated {formatDateTime(new Date())}</span>
          </div>
        </div>
      </div>
    </>
  );
}

// The four standard financial statements, all derived live from the
// general ledger — nothing here is stored, every number is a query over
// JournalLine as of/between the chosen date(s).
export function StatementsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [tab, setTab] = useState('trial-balance');
  const [asOf, setAsOf] = useState(new Date().toISOString().slice(0, 10));
  const [from, setFrom] = useState(new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10));
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><MoneyDocIcon /></span>
        <div className="page-header-text">
          <h2>Financial Statements</h2>
          <p className="page-subhead">
            Trial Balance, Income Statement, Balance Sheet, and Cash Flow Statement — generated live from the general
            ledger. Every statement can be printed, downloaded as a PDF, or exported as a CSV. Switch between the four
            with the tabs below, and set a date range to recalculate any of them for exactly that period.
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

      <div className="tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`tab-button${tab === t.key ? ' active' : ''}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="inline-form">
        {(tab === 'trial-balance' || tab === 'balance-sheet') && (
          <div className="form-field">
            <label htmlFor="statement-as-of">As of</label>
            <DatePicker id="statement-as-of" value={asOf} onChange={(e) => setAsOf(e.target.value)} />
          </div>
        )}
        {(tab === 'income-statement' || tab === 'cash-flow' || tab === 'general-ledger') && (
          <>
            <div className="form-field">
              <label htmlFor="statement-from">From (optional)</label>
              <DatePicker id="statement-from" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="statement-to">To (optional)</label>
              <DatePicker id="statement-to" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </>
        )}
      </div>

      {tab === 'general-ledger' && <GeneralLedgerTable from={from} to={to} />}
      {tab === 'trial-balance' && <TrialBalanceTable asOf={asOf} />}
      {tab === 'income-statement' && <IncomeStatementTable from={from} to={to} />}
      {tab === 'balance-sheet' && <BalanceSheetTable asOf={asOf} />}
      {tab === 'cash-flow' && <CashFlowTable from={from} to={to} />}
    </div>
  );
}
