import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchBankReconciliationReport } from './api';
import { generateAccountingReportPdf, formatAmount } from './reportPdf';
import { printReport, useClearPrintClassAfterPrint } from './usePrintDocument';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { exportRowsAsCsv } from '../../lib/exportCsv';
import { useState } from 'react';
import { ChevronIcon, ScaleIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

function sourceLabel(sourceType) {
  return sourceType.replaceAll('_', ' ');
}

// The deliverable: the classic two-column bank reconciliation statement —
// Balance per Bank Statement (+ deposits in transit − outstanding
// withdrawals = Adjusted Bank Balance) alongside Balance per Books. Works
// for a still-IN_PROGRESS reconciliation (a live preview) or a COMPLETED
// one (the final, unchanging statement).
export function BankReconciliationReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  useClearPrintClassAfterPrint();

  const { data: report, isLoading, isError, error } = useQuery({
    queryKey: ['bank-reconciliation-report', id],
    queryFn: () => fetchBankReconciliationReport(id),
  });

  const logoUrl = user?.schoolLogoUrl || null;

  const handleExportCsv = () => exportRowsAsCsv({
    filename: `bank-reconciliation-${report.cashAccount.name.replace(/[^a-z0-9]+/gi, '-')}-${report.statementDate}`,
    columns: [
      { label: 'Type', accessor: (r) => r.type },
      { label: 'Date', accessor: (r) => formatDate(r.entryDate) },
      { label: 'Entry #', accessor: (r) => r.entryNumber },
      { label: 'Source', accessor: (r) => sourceLabel(r.sourceType) },
      { label: 'Description', accessor: (r) => r.description },
      { label: 'Amount (GHS)', accessor: (r) => (r.amount / 100).toFixed(2) },
    ],
    rows: [
      ...report.depositsInTransit.map((r) => ({ ...r, type: 'Deposit in transit', amount: r.debitPesewas - r.creditPesewas })),
      ...report.outstandingWithdrawals.map((r) => ({ ...r, type: 'Outstanding withdrawal', amount: r.creditPesewas - r.debitPesewas })),
    ],
  });

  const handleDownload = async () => {
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateAccountingReportPdf({
        title: 'Bank Reconciliation Report',
        schoolName: user?.schoolName,
        logoDataUrl,
        scopeLines: [
          `${report.cashAccount.name}${report.cashAccount.bankName ? ` (${report.cashAccount.bankName})` : ''}`,
          `Statement date: ${formatDate(report.statementDate)}`,
        ],
        summaryStats: [
          { label: 'Statement balance', value: formatAmount(report.statementEndingBalancePesewas) },
          { label: 'Adjusted bank balance', value: formatAmount(report.adjustedBankBalancePesewas) },
          { label: 'Balance per books', value: formatAmount(report.bookBalancePesewas) },
          { label: 'Difference', value: formatAmount(report.differencePesewas) },
        ],
        sections: [
          {
            heading: 'Deposits in transit (recorded in books, not yet on the statement)',
            head: [['Date', 'Entry #', 'Source', 'Description', 'Amount']],
            rows: report.depositsInTransit.map((r) => [
              formatDate(r.entryDate), r.entryNumber, sourceLabel(r.sourceType), r.description,
              formatAmount(r.debitPesewas - r.creditPesewas),
            ]),
          },
          {
            heading: 'Outstanding withdrawals (recorded in books, not yet on the statement)',
            head: [['Date', 'Entry #', 'Source', 'Description', 'Amount']],
            rows: report.outstandingWithdrawals.map((r) => [
              formatDate(r.entryDate), r.entryNumber, sourceLabel(r.sourceType), r.description,
              formatAmount(r.creditPesewas - r.debitPesewas),
            ]),
          },
        ],
        filenameParts: ['bank-reconciliation', report.cashAccount.name, report.statementDate],
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    }
  };

  if (isLoading) return <p>Loading…</p>;
  if (isError) return <p className="form-error">{getErrorMessage(error, 'Failed to load the reconciliation report.')}</p>;

  const depositsInTransit = report.depositsInTransit || EMPTY_ARRAY;
  const outstandingWithdrawals = report.outstandingWithdrawals || EMPTY_ARRAY;
  const isBalanced = report.differencePesewas === 0;

  return (
    <div className="report-page-cards-blue">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><ScaleIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Bank Reconciliation Report</h2>
          <p className="page-subhead">
            {report.cashAccount.name}{report.cashAccount.bankName ? ` · ${report.cashAccount.bankName}` : ''}
            {' '}· Statement date {formatDate(report.statementDate)}
            {' '}· {report.reconciliation.status === 'COMPLETED' ? 'Completed' : 'In progress'}
            {' '}— statement balance, adjusted bank balance, and balance per books below, plus every deposit in transit
            and outstanding withdrawal still keeping them apart.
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

      <div className="dashboard-grid">
        <div className="dashboard-card">
          <span className="dashboard-card-label">Statement balance</span>
          <p className="dashboard-card-main">{formatGHS(report.statementEndingBalancePesewas)}</p>
        </div>
        <div className="dashboard-card">
          <span className="dashboard-card-label">Adjusted bank balance</span>
          <p className="dashboard-card-main">{formatGHS(report.adjustedBankBalancePesewas)}</p>
        </div>
        <div className="dashboard-card">
          <span className="dashboard-card-label">Balance per books</span>
          <p className="dashboard-card-main">{formatGHS(report.bookBalancePesewas)}</p>
        </div>
        <div className="dashboard-card">
          <span className="dashboard-card-label">Difference</span>
          <p className="dashboard-card-main" style={{ color: isBalanced ? '#1baf7a' : '#e34948' }}>
            {formatGHS(report.differencePesewas)}
          </p>
          <p className="dashboard-card-meta">{isBalanced ? 'Balanced' : 'Not balanced'}</p>
        </div>
      </div>

      <div className="report-preview-toolbar">
        <p className="cell-muted">
          Prepared by {report.reconciliation.preparedBy?.fullName || report.reconciliation.preparedBy?.email || 'Unknown'}
          {report.reconciliation.completedBy && (
            <> · Completed by {report.reconciliation.completedBy.fullName || report.reconciliation.completedBy.email}{' '}
              on {formatDateTime(report.reconciliation.completedAt)}
            </>
          )}
        </p>
        <div className="row-actions">
          <button type="button" onClick={printReport}>Print</button>
          <button type="button" onClick={handleExportCsv}>Export CSV</button>
          <button type="button" onClick={handleDownload}>Download PDF</button>
        </div>
      </div>

      <div className="report-print-area">
        <div className="ledger-section">
          <h4>Balance per bank statement</h4>
          <table className="chart-data-table">
            <tbody>
              <tr><td>Balance per bank statement, {formatDate(report.statementDate)}</td><td className="cell-amount">{formatGHS(report.statementEndingBalancePesewas)}</td></tr>
              <tr><td>Add: Deposits in transit</td><td className="cell-amount">{formatGHS(report.depositsInTransitTotalPesewas)}</td></tr>
              <tr><td>Less: Outstanding withdrawals</td><td className="cell-amount">({formatGHS(report.outstandingWithdrawalsTotalPesewas)})</td></tr>
              <tr><td><strong>Adjusted bank balance</strong></td><td className="cell-amount"><strong>{formatGHS(report.adjustedBankBalancePesewas)}</strong></td></tr>
            </tbody>
          </table>

          <h4>Balance per books</h4>
          <table className="chart-data-table">
            <tbody>
              <tr><td>Balance per books, {formatDate(report.statementDate)}</td><td className="cell-amount">{formatGHS(report.bookBalancePesewas)}</td></tr>
              <tr><td><strong>Adjusted book balance</strong></td><td className="cell-amount"><strong>{formatGHS(report.bookBalancePesewas)}</strong></td></tr>
            </tbody>
          </table>
        </div>

        <div className="ledger-section">
          <h4>Deposits in transit</h4>
          <div className="table-scroll">
            <table>
              <thead><tr><th>Date</th><th>Entry #</th><th>Source</th><th>Description</th><th className="cell-amount">Amount</th></tr></thead>
              <tbody>
                {depositsInTransit.map((r) => (
                  <tr key={r.id}>
                    <td>{formatDate(r.entryDate)}</td>
                    <td>{r.entryNumber}</td>
                    <td className="cell-muted">{sourceLabel(r.sourceType)}</td>
                    <td className="cell-muted">{r.description}</td>
                    <td className="cell-amount">{formatGHS(r.debitPesewas - r.creditPesewas)}</td>
                  </tr>
                ))}
                {depositsInTransit.length === 0 && <tr><td colSpan={5} className="cell-muted">None.</td></tr>}
              </tbody>
            </table>
          </div>

          <h4>Outstanding withdrawals</h4>
          <div className="table-scroll">
            <table>
              <thead><tr><th>Date</th><th>Entry #</th><th>Source</th><th>Description</th><th className="cell-amount">Amount</th></tr></thead>
              <tbody>
                {outstandingWithdrawals.map((r) => (
                  <tr key={r.id}>
                    <td>{formatDate(r.entryDate)}</td>
                    <td>{r.entryNumber}</td>
                    <td className="cell-muted">{sourceLabel(r.sourceType)}</td>
                    <td className="cell-muted">{r.description}</td>
                    <td className="cell-amount">{formatGHS(r.creditPesewas - r.debitPesewas)}</td>
                  </tr>
                ))}
                {outstandingWithdrawals.length === 0 && <tr><td colSpan={5} className="cell-muted">None.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
