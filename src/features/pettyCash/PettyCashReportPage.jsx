import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchPettyCashVouchers } from './api';
import { fetchExpenseItems } from '../expenses/api';
import { PettyCashReportDocument } from './PettyCashReportDocument';
import { generatePettyCashReportPdf } from './pettyCashReportPdf';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { CashIcon, ChevronIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const today = () => new Date().toISOString().slice(0, 10);
const emptyRange = { from: today(), to: today(), expenseItemId: 'all' };

// Same print mechanism as expenses/ExpenseReportPage.jsx and every other
// report page — reveals .report-print-area via the shared "printing-document"
// body class (see index.css's @media print block).
function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

export function PettyCashReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();

  const [range, setRange] = useState(emptyRange);
  const [exporting, setExporting] = useState(false);

  const { data: expenseItems = [] } = useQuery({ queryKey: ['expense-items'], queryFn: fetchExpenseItems });

  const { data: vouchers = [], isLoading } = useQuery({
    queryKey: ['petty-cash-report', range.from, range.to],
    queryFn: () => fetchPettyCashVouchers({ status: 'ACTIVE', from: range.from, to: range.to }),
    enabled: !!range.from && !!range.to,
  });

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  // Scoping by category happens client-side — the vouchers endpoint doesn't
  // take an expenseItemId filter (petty cash volumes are small enough that
  // fetching the date range once and filtering in memory is simpler than
  // adding another query param the backend has to support).
  const scopedVouchers = range.expenseItemId === 'all'
    ? vouchers
    : vouchers.filter((v) => v.expenseItem?.id === range.expenseItemId);
  const totalPesewas = scopedVouchers.reduce((sum, v) => sum + v.amountPesewas, 0);

  const selectedItem = expenseItems.find((i) => i.id === range.expenseItemId);
  const scopeLabel = selectedItem?.name || 'All categories';

  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generatePettyCashReportPdf({
        vouchers: scopedVouchers,
        totalPesewas,
        schoolName: user?.schoolName,
        logoDataUrl,
        from: range.from,
        to: range.to,
        scopeLabel,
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
        <span className="page-header-icon" aria-hidden="true"><CashIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Petty Cash Report</h2>
          <p className="page-subhead">
            Generate a printable, downloadable PDF report of petty cash disbursements over a date range, optionally
            scoped to one category. Voided vouchers are excluded — this reflects what was actually spent, useful for
            reconciling the float&apos;s balance against its receipts.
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
          <label htmlFor="petty-cash-report-from">From</label>
          <DatePicker
            id="petty-cash-report-from"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="petty-cash-report-to">To</label>
          <DatePicker
            id="petty-cash-report-to"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="petty-cash-report-category">Category</label>
          <select
            id="petty-cash-report-category"
            value={range.expenseItemId}
            onChange={(e) => setRange({ ...range, expenseItemId: e.target.value })}
          >
            <option value="all">All categories</option>
            {expenseItems.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          <div className="report-preview-toolbar">
            <p className="cell-muted">{range.from} – {range.to} — {scopeLabel}</p>
            <div className="row-actions">
              <button type="button" onClick={printReport}>Print</button>
              <button type="button" onClick={handleDownload} disabled={exporting}>
                {exporting ? 'Preparing PDF…' : 'Download PDF'}
              </button>
            </div>
          </div>
          <div className="report-print-area">
            <PettyCashReportDocument
              vouchers={scopedVouchers}
              totalPesewas={totalPesewas}
              schoolName={user?.schoolName}
              logoSrc={logoUrl}
              from={range.from}
              to={range.to}
              scopeLabel={scopeLabel}
            />
          </div>
        </>
      )}
    </div>
  );
}
