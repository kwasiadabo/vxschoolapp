import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchLevyPayments, fetchLevies } from './api';
import { fetchClasses } from '../academic/api';
import { LevyPaymentsReportDocument } from './LevyPaymentsReportDocument';
import { generateLevyPaymentsReportPdf } from './levyReportPdf';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { DatePicker } from '../../components/DatePicker';
import { ChevronIcon, ClipboardCheckIcon } from '../../app/AppLayout';

const today = () => new Date().toISOString().slice(0, 10);
const emptyRange = {
  from: today(), to: today(), levyId: 'all', classId: 'all',
};

// Same print mechanism as financials/PaymentsReportPage.jsx — reveals
// .report-print-area via the shared "printing-document" body class.
function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

export function LevyPaymentsReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();

  const [range, setRange] = useState(emptyRange);
  const [exporting, setExporting] = useState(false);

  const { data: levies = [] } = useQuery({ queryKey: ['levies'], queryFn: () => fetchLevies() });
  const { data: classes = [] } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });

  const { data, isLoading } = useQuery({
    queryKey: ['levy-payments-report', range.from, range.to, range.levyId, range.classId],
    queryFn: () => fetchLevyPayments({
      from: range.from,
      to: range.to,
      levyId: range.levyId !== 'all' ? range.levyId : undefined,
      classId: range.classId !== 'all' ? range.classId : undefined,
    }),
    enabled: !!range.from && !!range.to,
  });

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const selectedLevy = levies.find((l) => l.id === range.levyId);
  const selectedClass = classes.find((c) => c.id === range.classId);
  const scopeLabel = [selectedLevy?.name, selectedClass?.name].filter(Boolean).join(' · ') || 'All levies';

  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateLevyPaymentsReportPdf({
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
        <span className="page-header-icon" aria-hidden="true"><ClipboardCheckIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Levy Collections Report</h2>
          <p className="page-subhead">
            Generate a printable, downloadable PDF report of levy payments collected over a date range,
            optionally scoped to one levy or class. Useful for reconciling a single levy&apos;s collections
            separately from regular school fees.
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

      <PageCard>
        <PageCard.Body>
          <div className="fee-amount-scope-row">
            <div className="form-field">
              <label htmlFor="levy-payments-report-from">From</label>
              <DatePicker
                id="levy-payments-report-from"
                value={range.from}
                onChange={(e) => setRange({ ...range, from: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label htmlFor="levy-payments-report-to">To</label>
              <DatePicker
                id="levy-payments-report-to"
                value={range.to}
                onChange={(e) => setRange({ ...range, to: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label htmlFor="levy-payments-report-levy">Levy</label>
              <select
                id="levy-payments-report-levy"
                value={range.levyId}
                onChange={(e) => setRange({ ...range, levyId: e.target.value })}
              >
                <option value="all">All levies</option>
                {levies.map((levy) => (
                  <option key={levy.id} value={levy.id}>{levy.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="levy-payments-report-class">Class</label>
              <select
                id="levy-payments-report-class"
                value={range.classId}
                onChange={(e) => setRange({ ...range, classId: e.target.value })}
              >
                <option value="all">All classes</option>
                {classes.map((klass) => (
                  <option key={klass.id} value={klass.id}>{klass.name}</option>
                ))}
              </select>
            </div>
          </div>
        </PageCard.Body>
      </PageCard>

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
            <LevyPaymentsReportDocument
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
