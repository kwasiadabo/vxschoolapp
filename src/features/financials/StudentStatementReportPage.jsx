import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchStudentFinancialStatement } from './api';
import { fetchStudents } from '../students/api';
import { SearchableSelect } from '../../components/SearchableSelect';
import { StudentStatementReportDocument } from './StudentStatementReportDocument';
import { generateStudentStatementPdf } from './reportPdf';
import { loadImageAsDataUrl } from './billPdf';
import { DatePicker } from '../../components/DatePicker';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { ChevronIcon, LedgerIcon } from '../../app/AppLayout';

const today = () => new Date().toISOString().slice(0, 10);
const startOfYear = () => `${new Date().getFullYear()}-01-01`;

// Printing reuses the shared "printing-document" print mechanism (see
// index.css's @media print block) — for a page-level report it reveals
// .report-print-area rather than a modal.
function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

export function StudentStatementReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();

  const [studentId, setStudentId] = useState('');
  const [range, setRange] = useState({ from: startOfYear(), to: today() });
  const [exporting, setExporting] = useState(false);

  const { data: students = [] } = useQuery({ queryKey: ['students', 'ACTIVE'], queryFn: () => fetchStudents('ACTIVE') });

  const studentOptions = useMemo(
    () => students.map((s) => ({ value: s.id, label: `${s.fullName} (${s.studentNumber})` })),
    [students],
  );

  const { data, isLoading } = useQuery({
    queryKey: ['student-financial-statement', studentId, range.from, range.to],
    queryFn: () => fetchStudentFinancialStatement(studentId, { from: range.from, to: range.to }),
    enabled: !!studentId && !!range.from && !!range.to,
  });

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async () => {
    if (!data) return;
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateStudentStatementPdf({
        student: data.student,
        bills: data.bills,
        payments: data.payments,
        openingBalancePesewas: data.openingBalancePesewas,
        closingBalancePesewas: data.closingBalancePesewas,
        schoolName: user?.schoolName,
        logoDataUrl,
        from: range.from,
        to: range.to,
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
        <span className="page-header-icon" aria-hidden="true"><LedgerIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Student Financial Statement</h2>
          <p className="page-subhead">
            Generate a printable, downloadable statement of a student&apos;s bills against payments over a date range,
            with a running balance after each line so you can see exactly when they fell behind or caught up.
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
        <div className="form-field statement-report-student-field">
          <label htmlFor="statement-report-student">Student</label>
          <SearchableSelect
            options={studentOptions}
            value={studentId}
            onChange={setStudentId}
            placeholder="Select a student…"
            ariaLabelledBy="statement-report-student"
          />
        </div>
        <div className="form-field">
          <label htmlFor="statement-report-from">From</label>
          <DatePicker
            id="statement-report-from"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="statement-report-to">To</label>
          <DatePicker
            id="statement-report-to"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </div>
      </div>

      {!studentId && <p className="cell-muted">Select a student to generate their statement.</p>}

      {studentId && (isLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          <div className="report-preview-toolbar">
            <p className="cell-muted">{range.from} – {range.to}</p>
            <div className="row-actions">
              <button type="button" onClick={printReport}>Print</button>
              <button type="button" onClick={handleDownload} disabled={exporting}>
                {exporting ? 'Preparing PDF…' : 'Download PDF'}
              </button>
            </div>
          </div>
          <div className="report-print-area">
            <StudentStatementReportDocument
              student={data?.student}
              bills={data?.bills || []}
              payments={data?.payments || []}
              openingBalancePesewas={data?.openingBalancePesewas || 0}
              closingBalancePesewas={data?.closingBalancePesewas || 0}
              schoolName={user?.schoolName}
              logoSrc={logoUrl}
              from={range.from}
              to={range.to}
            />
          </div>
        </>
      ))}
    </div>
  );
}
