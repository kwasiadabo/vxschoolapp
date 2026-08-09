import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchBillPayments } from './api';
import { fetchLevels, fetchClasses } from '../academic/api';
import { PaymentsReportDocument } from './PaymentsReportDocument';
import { generatePaymentsReportPdf } from './reportPdf';
import { loadImageAsDataUrl } from './billPdf';
import { DatePicker } from '../../components/DatePicker';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { ChevronIcon, DocumentChartIcon } from '../../app/AppLayout';

const today = () => new Date().toISOString().slice(0, 10);
const emptyRange = {
  from: today(), to: today(), levelId: 'all', classId: 'all',
};

// Printing reuses the shared "printing-document" print mechanism (see
// index.css's @media print block) — for a page-level report it reveals
// .report-print-area rather than a modal.
function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

export function PaymentsReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();

  const [range, setRange] = useState(emptyRange);
  const [exporting, setExporting] = useState(false);

  const { data: levels = [] } = useQuery({ queryKey: ['levels'], queryFn: fetchLevels });
  const { data: classes = [] } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });

  const { data, isLoading } = useQuery({
    queryKey: ['bill-payments', range.from, range.to, range.levelId, range.classId],
    queryFn: () => fetchBillPayments({
      from: range.from,
      to: range.to,
      levelId: range.levelId !== 'all' ? range.levelId : undefined,
      classId: range.classId !== 'all' ? range.classId : undefined,
    }),
    enabled: !!range.from && !!range.to,
  });

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const classFilterOptions = range.levelId === 'all' ? classes : classes.filter((c) => c.levelId === range.levelId);
  const selectedLevel = levels.find((l) => l.id === range.levelId);
  const selectedClass = classes.find((c) => c.id === range.classId);
  const scopeLabel = selectedClass?.name || selectedLevel?.name || 'All classes';

  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generatePaymentsReportPdf({
        payments: data?.payments || [],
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
        <span className="page-header-icon" aria-hidden="true"><DocumentChartIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Fee Payments Report</h2>
          <p className="page-subhead">
            Generate a printable, downloadable PDF report of fee payments collected over a date range,
            optionally scoped to a level or class. Each payment&apos;s method, receipt number, and date are listed,
            with a total for the period.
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
          <label htmlFor="payments-report-from">From</label>
          <DatePicker
            id="payments-report-from"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="payments-report-to">To</label>
          <DatePicker
            id="payments-report-to"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="payments-report-level">Level</label>
          <select
            id="payments-report-level"
            value={range.levelId}
            onChange={(e) => setRange({ ...range, levelId: e.target.value, classId: 'all' })}
          >
            <option value="all">All levels</option>
            {levels.map((level) => (
              <option key={level.id} value={level.id}>{level.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="payments-report-class">Class</label>
          <select
            id="payments-report-class"
            value={range.classId}
            onChange={(e) => setRange({ ...range, classId: e.target.value })}
          >
            <option value="all">All classes</option>
            {classFilterOptions.map((klass) => (
              <option key={klass.id} value={klass.id}>{klass.name}</option>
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
            <PaymentsReportDocument
              payments={data?.payments || []}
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
