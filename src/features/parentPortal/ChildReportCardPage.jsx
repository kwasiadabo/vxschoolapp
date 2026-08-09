import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { fetchChildren, fetchChildReportCard } from './api';
import { fetchAcademicYears, fetchTerms, fetchClasses } from '../academic/api';
import { fetchGradingSettings } from '../assessment/api';
import { ReportCardDocument } from '../reportCards/ReportCardDocument';
import { generateReportCardsPdf, loadImageAsDataUrl } from '../reportCards/reportCardPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { CertificateIcon, ChevronIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

function PendingNoticeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 8v5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="16.2" r="0.9" fill="currentColor" />
    </svg>
  );
}

export function ChildReportCardPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { studentId } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [exporting, setExporting] = useState(false);

  const [academicYearId, setAcademicYearId] = useState('');
  const [termId, setTermId] = useState('');

  const { data: children = EMPTY_ARRAY } = useQuery({ queryKey: ['parent-children'], queryFn: fetchChildren });
  const child = children.find((c) => c.id === studentId);

  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', academicYearId],
    queryFn: () => fetchTerms(academicYearId),
    enabled: !!academicYearId,
  });
  const { data: allClasses = EMPTY_ARRAY } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });
  const { data: gradingSettings } = useQuery({ queryKey: ['grading-settings'], queryFn: fetchGradingSettings });

  useEffect(() => {
    if (!academicYearId && academicYears.length > 0) {
      setAcademicYearId((academicYears.find((y) => y.isCurrent) || academicYears[0]).id);
    }
  }, [academicYears, academicYearId]);

  useEffect(() => {
    setTermId('');
  }, [academicYearId]);

  useEffect(() => {
    if (!termId && terms.length > 0) {
      setTermId((terms.find((t) => t.isCurrent) || terms[0]).id);
    }
  }, [terms, termId]);

  const enabled = !!studentId && !!termId;
  const { data: reportCard, isLoading, error } = useQuery({
    queryKey: ['parent-report-card', studentId, termId],
    queryFn: () => fetchChildReportCard(studentId, termId),
    enabled,
    retry: false,
  });

  const selectedTerm = terms.find((t) => t.id === termId);
  const selectedAcademicYear = academicYears.find((y) => y.id === academicYearId);
  const className = child?.className || allClasses.find((c) => c.id === reportCard?.classId)?.name;
  const promotedToClassName = reportCard?.promotedToClassId
    ? allClasses.find((c) => c.id === reportCard.promotedToClassId)?.name
    : null;

  const logoUrl = user?.schoolLogoUrl || null;

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const handleDownload = async () => {
    if (!reportCard) return;
    setExporting(true);
    try {
      const [logoDataUrl, photoDataUrl] = await Promise.all([
        loadImageAsDataUrl(logoUrl),
        loadImageAsDataUrl(reportCard.student.photoUrl),
      ]);
      const photoDataUrls = new Map([[reportCard.student.id, photoDataUrl]]);
      generateReportCardsPdf({
        reportCards: [reportCard],
        schoolName: user?.schoolName,
        schoolAddress: user?.schoolAddress,
        schoolPhone: user?.schoolPhone,
        logoDataUrl,
        className,
        termName: selectedTerm?.name,
        academicYearName: selectedAcademicYear?.name,
        caWeight: gradingSettings?.caWeight,
        examWeight: gradingSettings?.examWeight,
        promotedToClassName,
        photoDataUrls,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <Link to={`/parent/children/${studentId}`} className="back-link">← Back to {child?.fullName || 'profile'}</Link>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><CertificateIcon /></span>
        <div className="page-header-text">
          <h2>Report Card — {child?.fullName || ''}</h2>
          <p className="page-subhead">
            {child?.fullName || 'Your child'}&apos;s published results for the selected academic year and term —
            download or print it once it&apos;s ready.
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
          <label htmlFor="parent-rc-year">Academic year</label>
          <select id="parent-rc-year" value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)}>
            <option value="" disabled>Select year</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="parent-rc-term">Term</label>
          <select id="parent-rc-term" value={termId} onChange={(e) => setTermId(e.target.value)} disabled={!academicYearId}>
            <option value="" disabled>Select term</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}{t.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
      </div>

      {!enabled ? (
        <p className="cell-muted">Select a term to view the report card.</p>
      ) : error ? (
        <div className="report-card-pending-notice">
          <PendingNoticeIcon />
          <p>{getErrorMessage(error, 'This report card has not been published yet — check back once your school finalizes it.')}</p>
        </div>
      ) : isLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          <div className="report-preview-toolbar">
            <p className="cell-muted">{selectedTerm?.name} — {selectedAcademicYear?.name}</p>
            <div className="row-actions">
              <button type="button" onClick={printReport}>Print</button>
              <button type="button" onClick={handleDownload} disabled={exporting}>
                {exporting ? 'Preparing PDF…' : 'Download PDF'}
              </button>
            </div>
          </div>
          <div className="report-print-area">
            <ReportCardDocument
              reportCard={reportCard}
              schoolName={user?.schoolName}
              schoolLogoUrl={logoUrl}
              schoolAddress={user?.schoolAddress}
              schoolPhone={user?.schoolPhone}
              className={className}
              termName={selectedTerm?.name}
              academicYearName={selectedAcademicYear?.name}
              caWeight={gradingSettings?.caWeight}
              examWeight={gradingSettings?.examWeight}
              promotedToClassName={promotedToClassName}
            />
          </div>
        </>
      )}
    </div>
  );
}
