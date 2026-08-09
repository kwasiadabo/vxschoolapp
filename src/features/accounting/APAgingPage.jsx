import { useQuery } from '@tanstack/react-query';
import { fetchApAging } from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { getErrorMessage } from '../../lib/errorMessage';
import { exportRowsAsCsv } from '../../lib/exportCsv';
import { generateAccountingReportPdf, formatAmount } from './reportPdf';
import { printReport, useClearPrintClassAfterPrint } from './usePrintDocument';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { useState } from 'react';
import { ChevronIcon, ClockDocIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];
const EMPTY_TOTALS = {};

// Every approved-but-unpaid expense request, i.e. the current Accounts
// Payable balance — the liability side counterpart to the existing
// Debtors Report (Accounts Receivable) in Financials.
export function APAgingPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();
  const { data, isLoading, isError, error } = useQuery({ queryKey: ['ap-aging'], queryFn: fetchApAging });
  const rows = data?.rows ?? EMPTY_ARRAY;
  const totalsByBucket = data?.totalsByBucket ?? EMPTY_TOTALS;

  useClearPrintClassAfterPrint();
  const logoUrl = user?.schoolLogoUrl || null;

  const handleExportCsv = () => exportRowsAsCsv({
    filename: 'ap-aging',
    columns: [
      { label: 'Date', accessor: (r) => r.expenseDate },
      { label: 'Item', accessor: (r) => r.expenseItemName },
      { label: 'Description', accessor: (r) => r.description },
      { label: 'Amount (GHS)', accessor: (r) => (r.amountPesewas / 100).toFixed(2) },
      { label: 'Age bucket', accessor: (r) => r.bucket },
    ],
    rows,
  });

  const handleDownload = async () => {
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateAccountingReportPdf({
        title: 'Accounts Payable Aging',
        schoolName: user?.schoolName,
        logoDataUrl,
        scopeLines: [`As of ${formatDate(new Date().toISOString().slice(0, 10))}`],
        sections: [
          {
            heading: 'Aging summary',
            head: [['Bucket', 'Amount']],
            rows: Object.entries(totalsByBucket).map(([bucket, amountPesewas]) => [bucket, formatAmount(amountPesewas)])
              .concat([['Total outstanding', formatAmount(data?.totalOutstandingPesewas)]]),
            columnStyles: { 1: { halign: 'right' } },
          },
          {
            heading: 'Outstanding items',
            head: [['Date', 'Item', 'Description', 'Amount', 'Age']],
            rows: rows.map((r) => [formatDate(r.expenseDate), r.expenseItemName, r.description, formatAmount(r.amountPesewas), r.bucket]),
            columnStyles: { 3: { halign: 'right' } },
          },
        ],
        filenameParts: ['ap-aging'],
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    }
  };

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><ClockDocIcon /></span>
        <div className="page-header-text">
          <h2>Accounts Payable Aging</h2>
          <p className="page-subhead">
            Every expense approved but not yet paid, aged from its expense date — the amount the school currently owes.
            Grouped into aging buckets so overdue amounts stand out, with the full itemized list underneath; export it to
            CSV or download it as a PDF.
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

      {isLoading ? <p>Loading…</p> : isError ? (
        <p className="form-error">{getErrorMessage(error, 'Failed to load AP aging.')}</p>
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
                  <h3 className="report-document-title">Accounts Payable Aging</h3>
                </div>
              </div>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>#</th><th>Bucket</th><th className="cell-amount">Amount</th></tr>
                  </thead>
                  <tbody>
                    {Object.entries(totalsByBucket).map(([bucket, amountPesewas], index) => (
                      <tr key={bucket}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>{bucket}</td>
                        <td className="cell-amount">{formatGHS(amountPesewas)}</td>
                      </tr>
                    ))}
                    <tr className="totals-row">
                      <td></td>
                      <td>Total outstanding</td>
                      <td className="cell-amount">{formatGHS(data?.totalOutstandingPesewas)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="ledger-section">
                <h4>Outstanding items</h4>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr><th>#</th><th>Date</th><th>Item</th><th>Description</th><th className="cell-amount">Amount</th><th>Age</th></tr>
                    </thead>
                    <tbody>
                      {rows.map((row, index) => (
                        <tr key={row.id}>
                          <td className="cell-muted">{index + 1}</td>
                          <td>{formatDate(row.expenseDate)}</td>
                          <td>{row.expenseItemName}</td>
                          <td>{row.description}</td>
                          <td className="cell-amount">{formatGHS(row.amountPesewas)}</td>
                          <td className="cell-muted">{row.bucket}</td>
                        </tr>
                      ))}
                      {rows.length === 0 && (
                        <tr><td colSpan={6} className="cell-muted">No outstanding expenses — everything approved has been paid.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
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
