import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams, Link } from 'react-router-dom';
import { fetchCashAccountStatement, fetchCashAccounts } from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { getErrorMessage } from '../../lib/errorMessage';
import { exportRowsAsCsv } from '../../lib/exportCsv';
import { generateAccountingReportPdf, formatAmount } from './reportPdf';
import { printReport, useClearPrintClassAfterPrint } from './usePrintDocument';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { BankIcon, ChevronIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];

// A running-balance statement for one named cash/bank/mobile-money
// account — every line that ever posted a debit or credit to it, in
// date order, with a running balance column. The cash-side counterpart
// to a student's financial statement in Financials.
export function CashAccountStatementPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  useClearPrintClassAfterPrint();

  const { data: cashAccounts = EMPTY_ARRAY } = useQuery({ queryKey: ['cash-accounts'], queryFn: () => fetchCashAccounts() });
  const cashAccount = cashAccounts.find((c) => c.id === id);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['cash-account-statement', id, from, to],
    queryFn: () => fetchCashAccountStatement(id, { from: from || undefined, to: to || undefined }),
  });

  const scopeLine = from || to ? `${from || 'inception'} – ${to || 'today'}` : 'All time';

  const handleExportCsv = () => exportRowsAsCsv({
    filename: `cash-statement-${cashAccount?.name || id}`,
    columns: [
      { label: 'Date', accessor: (r) => r.entryDate },
      { label: 'Entry #', accessor: (r) => r.entryNumber },
      { label: 'Description', accessor: (r) => r.description },
      { label: 'Source', accessor: (r) => r.sourceType },
      { label: 'Debit (GHS)', accessor: (r) => (r.debitPesewas / 100).toFixed(2) },
      { label: 'Credit (GHS)', accessor: (r) => (r.creditPesewas / 100).toFixed(2) },
      { label: 'Running balance (GHS)', accessor: (r) => (r.runningBalancePesewas / 100).toFixed(2) },
    ],
    rows: data?.lines ?? EMPTY_ARRAY,
  });

  const handleDownload = async () => {
    const logoUrl = user?.schoolLogoUrl || null;
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateAccountingReportPdf({
        title: `Cash Statement — ${cashAccount?.name || ''}`,
        schoolName: user?.schoolName,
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
        filenameParts: ['cash-statement', cashAccount?.name],
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    }
  };

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><BankIcon /></span>
        <div>
          <h2>Cash Statement {cashAccount ? `— ${cashAccount.name}` : ''}</h2>
          <p className="page-subhead">
            Every transaction that moved money in or out of this account, with a running balance. Choose a date range to
            narrow it down, then export the list as a CSV or download it as a PDF statement.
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

      <div className="inline-form">
        <div className="form-field">
          <label htmlFor="statement-from">From</label>
          <DatePicker id="statement-from" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="statement-to">To</label>
          <DatePicker id="statement-to" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="page-header-actions">
          <Link to="/admin/accounting/cash-accounts" className="button-link">Back to Cash Accounts</Link>
        </div>
      </div>

      {isLoading ? <p>Loading…</p> : isError ? (
        <p className="form-error">{getErrorMessage(error, 'Failed to load this statement.')}</p>
      ) : (
        <>
          <div className="report-preview-toolbar">
            <span />
            <div className="row-actions">
              <button type="button" onClick={printReport}>Print</button>
              <button type="button" onClick={handleExportCsv}>Export CSV</button>
              <button type="button" onClick={handleDownload}>Download PDF</button>
            </div>
          </div>

          <div className="report-print-area">
            <div className="report-document">
              <div className="report-document-header">
                <div>
                  <p className="report-document-school">{user?.schoolName || 'School'}</p>
                  <h3 className="report-document-title">Cash Statement — {cashAccount?.name}</h3>
                  <p className="report-document-scope">{scopeLine}</p>
                </div>
              </div>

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
    </div>
  );
}
