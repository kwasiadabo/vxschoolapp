import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchAdmissionPaymentsReport } from './api';
import { fetchLevels, fetchClasses } from '../academic/api';
import { AdmissionPaymentsReportDocument } from './AdmissionPaymentsReportDocument';
import { generateAdmissionPaymentsReportPdf } from './admissionPaymentsReportPdf';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { printReport, useClearPrintClassAfterPrint } from '../accounting/usePrintDocument';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { AdmissionReceiptIcon, ChevronIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const today = () => new Date().toISOString().slice(0, 10);
const startOfYear = () => `${new Date().getFullYear()}-01-01`;
const emptyRange = {
  from: startOfYear(), to: today(), levelId: 'all', classId: 'all',
};

export function AdmissionPaymentsReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();
  useClearPrintClassAfterPrint();

  const [range, setRange] = useState(emptyRange);
  const [exporting, setExporting] = useState(false);

  const { data: levels = [] } = useQuery({ queryKey: ['levels'], queryFn: fetchLevels });
  const { data: classes = [] } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });

  const { data, isLoading } = useQuery({
    queryKey: ['admission-payments-report', range.from, range.to, range.levelId, range.classId],
    queryFn: () => fetchAdmissionPaymentsReport({
      from: range.from,
      to: range.to,
      levelId: range.levelId !== 'all' ? range.levelId : undefined,
      classId: range.classId !== 'all' ? range.classId : undefined,
    }),
    enabled: !!range.from && !!range.to,
  });

  const classFilterOptions = range.levelId === 'all' ? classes : classes.filter((c) => c.levelId === range.levelId);
  const selectedLevel = levels.find((l) => l.id === range.levelId);
  const selectedClass = classes.find((c) => c.id === range.classId);
  const scopeLabel = selectedClass?.name || selectedLevel?.name || 'All classes';

  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateAdmissionPaymentsReportPdf({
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
        <span className="page-header-icon" aria-hidden="true"><AdmissionReceiptIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title report-page-title-green">Admission Fee Payments Report</h2>
          <p className="page-subhead">
            Generate a printable, downloadable PDF report of admission fee payments collected over a date range,
            optionally scoped to a level or class. Useful for tracking new-intake revenue separately from regular
            term fee collections.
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
          <label htmlFor="admission-payments-report-from">From</label>
          <DatePicker
            id="admission-payments-report-from"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="admission-payments-report-to">To</label>
          <DatePicker
            id="admission-payments-report-to"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="admission-payments-report-level">Level</label>
          <select
            id="admission-payments-report-level"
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
          <label htmlFor="admission-payments-report-class">Class</label>
          <select
            id="admission-payments-report-class"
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
            <AdmissionPaymentsReportDocument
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
