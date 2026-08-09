import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchBills, fetchBillAnalytics } from './api';
import { fetchAcademicYears, fetchTerms, fetchLevels, fetchClasses } from '../academic/api';
import { BillsReportDocument } from './BillsReportDocument';
import { generateBillsReportPdf } from './reportPdf';
import { loadImageAsDataUrl } from './billPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { ChevronIcon, DocumentCheckIcon } from '../../app/AppLayout';

const emptyScope = { academicYearId: '', termId: '', levelId: 'all', classId: 'all' };

// Printing reuses the shared "printing-document" print mechanism (see
// index.css's @media print block) — for a page-level report it reveals
// .report-print-area rather than a modal.
function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

export function BillsReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();

  const [scope, setScope] = useState(emptyScope);
  const [exporting, setExporting] = useState(false);

  const { data: academicYears = [] } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: levels = [] } = useQuery({ queryKey: ['levels'], queryFn: fetchLevels });
  const { data: classes = [] } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });
  const { data: terms = [] } = useQuery({
    queryKey: ['terms', scope.academicYearId],
    queryFn: () => fetchTerms(scope.academicYearId),
    enabled: !!scope.academicYearId,
  });

  useEffect(() => {
    if (!scope.academicYearId && academicYears.length > 0) {
      setScope((prev) => ({ ...prev, academicYearId: (academicYears.find((y) => y.isCurrent) || academicYears[0]).id }));
    }
  }, [academicYears, scope.academicYearId]);

  useEffect(() => {
    setScope((prev) => ({ ...prev, termId: '' }));
  }, [scope.academicYearId]);

  useEffect(() => {
    if (!scope.termId && terms.length > 0) {
      setScope((prev) => ({ ...prev, termId: (terms.find((t) => t.isCurrent) || terms[0]).id }));
    }
  }, [terms, scope.termId]);

  // Only confirmed bills are posted to a student's ledger — provisional
  // (still-editable) bills don't belong on a report meant to reflect actual
  // billing, so this is fixed rather than a user-selectable filter.
  const { data: bills = [], isLoading: billsLoading } = useQuery({
    queryKey: ['bills', scope.academicYearId, scope.termId, 'CONFIRMED', scope.levelId, scope.classId],
    queryFn: () => fetchBills({
      academicYearId: scope.academicYearId,
      termId: scope.termId,
      status: 'CONFIRMED',
      levelId: scope.levelId !== 'all' ? scope.levelId : undefined,
      classId: scope.classId !== 'all' ? scope.classId : undefined,
    }),
    enabled: !!scope.academicYearId && !!scope.termId,
  });

  const { data: billAnalytics } = useQuery({
    queryKey: ['bill-analytics', scope.academicYearId, scope.termId],
    queryFn: () => fetchBillAnalytics({ academicYearId: scope.academicYearId, termId: scope.termId }),
    enabled: !!scope.academicYearId && !!scope.termId,
  });

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const classFilterOptions = scope.levelId === 'all' ? classes : classes.filter((c) => c.levelId === scope.levelId);

  const selectedAcademicYear = academicYears.find((y) => y.id === scope.academicYearId);
  const selectedTerm = terms.find((t) => t.id === scope.termId);
  const selectedLevel = levels.find((l) => l.id === scope.levelId);
  const selectedClass = classes.find((c) => c.id === scope.classId);
  const scopeLabel = selectedClass?.name || selectedLevel?.name || 'All classes';

  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateBillsReportPdf({
        bills,
        summary: billAnalytics?.summary,
        schoolName: user?.schoolName,
        logoDataUrl,
        academicYearName: selectedAcademicYear?.name,
        termName: selectedTerm?.name,
        scopeLabel,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExporting(false);
    }
  };

  const ready = !!scope.academicYearId && !!scope.termId;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><DocumentCheckIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Bills Report</h2>
          <p className="page-subhead">
            Generate a printable, downloadable PDF report of confirmed bills for a term, optionally scoped to a level or
            class. Provisional (not yet confirmed) bills are excluded, since they haven&apos;t posted to any ledger yet.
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
          <label htmlFor="bills-report-year">Academic year</label>
          <select
            id="bills-report-year"
            value={scope.academicYearId}
            onChange={(e) => setScope({ ...scope, academicYearId: e.target.value })}
          >
            <option value="" disabled>Select year</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="bills-report-term">Term</label>
          <select
            id="bills-report-term"
            value={scope.termId}
            onChange={(e) => setScope({ ...scope, termId: e.target.value })}
            disabled={!scope.academicYearId}
          >
            <option value="" disabled>Select term</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}{t.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="bills-report-level">Level</label>
          <select
            id="bills-report-level"
            value={scope.levelId}
            onChange={(e) => setScope({ ...scope, levelId: e.target.value, classId: 'all' })}
          >
            <option value="all">All levels</option>
            {levels.map((level) => (
              <option key={level.id} value={level.id}>{level.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="bills-report-class">Class</label>
          <select
            id="bills-report-class"
            value={scope.classId}
            onChange={(e) => setScope({ ...scope, classId: e.target.value })}
          >
            <option value="all">All classes</option>
            {classFilterOptions.map((klass) => (
              <option key={klass.id} value={klass.id}>{klass.name}</option>
            ))}
          </select>
        </div>
      </div>

      {!ready ? (
        <p className="cell-muted">Select an academic year and term to see the report.</p>
      ) : billsLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          <div className="report-preview-toolbar">
            <p className="cell-muted">
              {selectedAcademicYear?.name} — {selectedTerm?.name}
            </p>
            <div className="row-actions">
              <button type="button" onClick={printReport}>Print</button>
              <button type="button" onClick={handleDownload} disabled={exporting}>
                {exporting ? 'Preparing PDF…' : 'Download PDF'}
              </button>
            </div>
          </div>
          <div className="report-print-area">
            <BillsReportDocument
              bills={bills}
              summary={billAnalytics?.summary}
              schoolName={user?.schoolName}
              logoSrc={logoUrl}
              academicYearName={selectedAcademicYear?.name}
              termName={selectedTerm?.name}
              scopeLabel={scopeLabel}
            />
          </div>
        </>
      )}
    </div>
  );
}
