import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchExpenseReport, fetchExpenseItems } from './api';
import { ExpenseReportDocument } from './ExpenseReportDocument';
import { generateExpenseReportPdf } from './expenseReportPdf';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { ChevronIcon, ClipboardIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const today = () => new Date().toISOString().slice(0, 10);
const emptyRange = { from: today(), to: today(), expenseItemId: 'all' };

// Same print mechanism as financials/PaymentsReportPage.jsx and
// levies/LevyPaymentsReportPage.jsx — reveals .report-print-area via the
// shared "printing-document" body class.
function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

export function ExpenseReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();

  const [range, setRange] = useState(emptyRange);
  const [exporting, setExporting] = useState(false);

  const { data: expenseItems = [] } = useQuery({ queryKey: ['expense-items'], queryFn: fetchExpenseItems });

  const { data, isLoading } = useQuery({
    queryKey: ['expense-report', range.from, range.to, range.expenseItemId],
    queryFn: () => fetchExpenseReport({
      from: range.from,
      to: range.to,
      expenseItemId: range.expenseItemId !== 'all' ? range.expenseItemId : undefined,
    }),
    enabled: !!range.from && !!range.to,
  });

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const selectedItem = expenseItems.find((i) => i.id === range.expenseItemId);
  const scopeLabel = selectedItem?.name || 'All expense items';

  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateExpenseReportPdf({
        expenses: data?.expenses || [],
        totalPesewas: data?.totalPesewas || 0,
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
        <span className="page-header-icon" aria-hidden="true"><ClipboardIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Expense Report</h2>
          <p className="page-subhead">
            Generate a printable, downloadable PDF report of approved (recorded) expenses over a date range, optionally
            scoped to one expense item. Only approved requests are included — pending and rejected ones never posted
            to the ledger.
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
          <label htmlFor="expense-report-from">From</label>
          <DatePicker
            id="expense-report-from"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="expense-report-to">To</label>
          <DatePicker
            id="expense-report-to"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="expense-report-item">Expense item</label>
          <select
            id="expense-report-item"
            value={range.expenseItemId}
            onChange={(e) => setRange({ ...range, expenseItemId: e.target.value })}
          >
            <option value="all">All expense items</option>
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
            <ExpenseReportDocument
              expenses={data?.expenses || []}
              totalPesewas={data?.totalPesewas || 0}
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
