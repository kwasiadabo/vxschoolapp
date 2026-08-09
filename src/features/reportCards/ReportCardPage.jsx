import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  fetchClassSummary, publishReportCard, publishClassReportCards, setClassNextTermStartDate, fetchReportCardHistory,
} from './api';
import { fetchGradingSettings } from '../assessment/api';
import { fetchMyClasses } from '../attendance/api';
import { fetchAcademicYears, fetchTerms, fetchClasses } from '../academic/api';
import { ReportCardDocument } from './ReportCardDocument';
import { generateReportCardsPdf, loadImageAsDataUrl, buildReportCardQrDataUrl } from './reportCardPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { CertificateIcon, ChevronIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];

function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

export function ReportCardPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [academicYearId, setAcademicYearId] = useState('');
  const [termId, setTermId] = useState('');
  const [classId, setClassId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [mode, setMode] = useState('single');
  const [exporting, setExporting] = useState(false);
  const [classNextTermStartDate, setClassNextTermStartDateInput] = useState('');

  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', academicYearId],
    queryFn: () => fetchTerms(academicYearId),
    enabled: !!academicYearId,
  });
  const { data: myClasses, isLoading: myClassesLoading } = useQuery({
    queryKey: ['attendance-my-classes'], queryFn: fetchMyClasses,
  });
  // Unconditional, unlike ExamScorePage/MarkSheetReportPage's gated fetch —
  // GET /classes has no role restriction, and this list is needed to resolve
  // a "promoted to" class name for display regardless of whether the caller
  // is restricted to specific classes for report-card generation itself.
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

  const unrestricted = !!myClasses?.unrestricted;
  const classOptions = unrestricted
    ? allClasses.map((c) => ({ id: c.id, name: c.name }))
    : (myClasses?.classes || EMPTY_ARRAY);
  const noClasses = !myClassesLoading && !unrestricted && classOptions.length === 0;

  const summaryEnabled = !!classId && !!termId;
  const summaryQueryKey = ['report-cards-class-summary', classId, termId];
  const { data: summary, isLoading: summaryLoading, error: summaryError } = useQuery({
    queryKey: summaryQueryKey,
    queryFn: () => fetchClassSummary({ classId, termId }),
    enabled: summaryEnabled,
    retry: false,
  });

  useEffect(() => {
    if (summaryError) toast.error(getErrorMessage(summaryError, 'You cannot access this class.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summaryError]);

  // getClassSummary's roster is already ordered alphabetically by last name
  // (resolveRoster) — no re-sort needed.
  const reportCards = summary?.reportCards || EMPTY_ARRAY;

  useEffect(() => {
    if (!studentId && reportCards.length > 0) setStudentId(reportCards[0].student.id);
    if (studentId && !reportCards.some((rc) => rc.student.id === studentId)) {
      setStudentId(reportCards[0]?.student.id || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportCards]);

  const selectedClass = classOptions.find((c) => c.id === classId);
  const selectedTerm = terms.find((t) => t.id === termId);
  const selectedAcademicYear = academicYears.find((y) => y.id === academicYearId);
  const selectedReportCard = reportCards.find((rc) => rc.student.id === studentId) || null;
  const promotedToClassName = selectedReportCard?.promotedToClassId
    ? allClasses.find((c) => c.id === selectedReportCard.promotedToClassId)?.name
    : null;

  const logoUrl = user?.schoolLogoUrl || null;
  const signatureUrl = user?.schoolHeadteacherSignatureUrl || null;
  const brandColor = user?.schoolBrandColor;
  const brandColorSecondary = user?.schoolBrandColorSecondary;

  // The performance-across-the-year chart only makes sense for one student
  // at a time — fetched just for single mode, keyed so switching student/
  // year refetches rather than showing a stale chart.
  const { data: historyData } = useQuery({
    queryKey: ['report-card-history', studentId, academicYearId],
    queryFn: () => fetchReportCardHistory(studentId, academicYearId),
    enabled: mode === 'single' && !!studentId && !!academicYearId,
  });
  const history = historyData?.history || EMPTY_ARRAY;

  // The QR (scan-to-verify) code needs the ReportCard row's own id, which
  // only exists once a card has been saved at least once (see
  // getOrDefaultRemarks's comment on the backend) — generated on the fly
  // here rather than stored, same as the ID card's own QR.
  const [qrDataUrl, setQrDataUrl] = useState(null);
  useEffect(() => {
    let cancelled = false;
    if (!selectedReportCard?.id) {
      setQrDataUrl(null);
      return undefined;
    }
    buildReportCardQrDataUrl(selectedReportCard.id).then((url) => {
      if (!cancelled) setQrDataUrl(url);
    });
    return () => { cancelled = true; };
  }, [selectedReportCard?.id]);

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const publishMutation = useMutation({
    mutationFn: (targetStudentId) => publishReportCard(targetStudentId, termId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: summaryQueryKey });
      toast.success('Report card published.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to publish report card.')),
  });

  const publishAllMutation = useMutation({
    mutationFn: () => publishClassReportCards(classId, termId),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: summaryQueryKey });
      toast.success(`Published ${result.publishedCount} report card${result.publishedCount === 1 ? '' : 's'}.`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to publish report cards.')),
  });

  const setNextTermStartDateMutation = useMutation({
    mutationFn: () => setClassNextTermStartDate(classId, termId, classNextTermStartDate),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: summaryQueryKey });
      const skippedNote = result.skippedCount > 0 ? ` (${result.skippedCount} already-published card${result.skippedCount === 1 ? '' : 's'} skipped)` : '';
      toast.success(`Next term's start date set for ${result.updatedCount} student${result.updatedCount === 1 ? '' : 's'}.${skippedNote}`);
    },
    onError: (err) => toast.error(getErrorMessage(err, "Failed to set next term's start date.")),
  });

  const handleManageRemarks = () => {
    if (!selectedReportCard) return;
    const params = new URLSearchParams({
      studentId: selectedReportCard.student.id, termId, classId, academicYearId, studentName: selectedReportCard.student.fullName,
    });
    navigate(`/admin/report-cards/remarks?${params.toString()}`);
  };

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      const signatureDataUrl = await loadImageAsDataUrl(signatureUrl);
      const cardsToExport = mode === 'single' && selectedReportCard ? [selectedReportCard] : reportCards;
      const photoDataUrls = new Map();
      const qrDataUrls = new Map();
      for (const rc of cardsToExport) {
        // eslint-disable-next-line no-await-in-loop
        photoDataUrls.set(rc.student.id, await loadImageAsDataUrl(rc.student.photoUrl));
        if (rc.id) {
          // eslint-disable-next-line no-await-in-loop
          qrDataUrls.set(rc.student.id, await buildReportCardQrDataUrl(rc.id));
        }
      }
      // The performance chart is only fetched for the currently-selected
      // single student (see the history query above) — bulk exports simply
      // omit that section for every card, rather than firing one history
      // request per roster student.
      const historyByStudent = new Map();
      if (mode === 'single' && selectedReportCard && history.length > 0) {
        historyByStudent.set(selectedReportCard.student.id, history);
      }
      generateReportCardsPdf({
        reportCards: cardsToExport,
        schoolName: user?.schoolName,
        schoolAddress: user?.schoolAddress,
        schoolPhone: user?.schoolPhone,
        schoolEmail: user?.schoolEmail,
        logoDataUrl,
        signatureDataUrl,
        className: selectedClass?.name,
        termName: selectedTerm?.name,
        academicYearName: selectedAcademicYear?.name,
        termStartDate: selectedTerm?.startDate,
        termEndDate: selectedTerm?.endDate,
        caWeight: gradingSettings?.caWeight,
        examWeight: gradingSettings?.examWeight,
        gradeBands: gradingSettings?.gradeBands,
        bestAggregateSubjectCount: gradingSettings?.bestAggregateSubjectCount,
        promotedToClassName,
        photoDataUrls,
        brandColor,
        brandColorSecondary,
        qrDataUrls,
        historyByStudent,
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
        <span className="page-header-icon" aria-hidden="true"><CertificateIcon /></span>
        <div className="page-header-text">
          <h2>Report Cards</h2>
          <p className="page-subhead">
            Generate a printable, downloadable report card for a student, or the whole class at once. Publishing is
            what makes it visible to parents — generating a preview here doesn&apos;t.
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

      {noClasses ? (
        <p className="cell-muted">
          You are not registered as the class teacher for any class yet. Contact your school administrator to get
          assigned before you can generate report cards.
        </p>
      ) : (
        <>
          <div className="fee-amount-scope-row">
            <div className="form-field">
              <label htmlFor="report-card-year">Academic year</label>
              <select id="report-card-year" value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)}>
                <option value="" disabled>Select year</option>
                {academicYears.map((y) => (
                  <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="report-card-term">Term</label>
              <select id="report-card-term" value={termId} onChange={(e) => setTermId(e.target.value)} disabled={!academicYearId}>
                <option value="" disabled>Select term</option>
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}{t.isCurrent ? ' (current)' : ''}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="report-card-class">Class</label>
              <select id="report-card-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="" disabled>Select class</option>
                {classOptions.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label id="report-card-mode-label">Mode</label>
              <div className="radio-option-group" role="radiogroup" aria-labelledby="report-card-mode-label">
                <label className={`radio-option${mode === 'single' ? ' active' : ''}`}>
                  <input type="radio" name="report-card-mode" checked={mode === 'single'} onChange={() => setMode('single')} />
                  <span className="radio-option-body">
                    <span className="radio-option-label">Single student</span>
                  </span>
                </label>
                <label className={`radio-option${mode === 'bulk' ? ' active' : ''}`}>
                  <input type="radio" name="report-card-mode" checked={mode === 'bulk'} onChange={() => setMode('bulk')} />
                  <span className="radio-option-body">
                    <span className="radio-option-label">Whole class</span>
                  </span>
                </label>
              </div>
            </div>
            {mode === 'single' && (
              <div className="form-field">
                <label htmlFor="report-card-student">Student</label>
                <select id="report-card-student" value={studentId} onChange={(e) => setStudentId(e.target.value)} disabled={!summaryEnabled}>
                  <option value="" disabled>Select student</option>
                  {reportCards.map((rc) => (
                    <option key={rc.student.id} value={rc.student.id}>{rc.student.fullName}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {!summaryEnabled ? (
            <p className="cell-muted">Select a term and class to see report cards.</p>
          ) : summaryError ? (
            <p className="cell-muted">{getErrorMessage(summaryError, 'You cannot access this class.')}</p>
          ) : summaryLoading ? (
            <p>Loading…</p>
          ) : mode === 'single' && !selectedReportCard ? (
            <p className="cell-muted">No students in this class.</p>
          ) : (
            <>
              {mode === 'bulk' && (
                <div className="fee-amount-scope-row">
                  <div className="form-field">
                    <label htmlFor="report-card-class-next-term">Next term starts (whole class)</label>
                    <DatePicker
                      id="report-card-class-next-term"
                      value={classNextTermStartDate}
                      onChange={(e) => setClassNextTermStartDateInput(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setNextTermStartDateMutation.mutate()}
                    disabled={!classNextTermStartDate || setNextTermStartDateMutation.isPending}
                  >
                    {setNextTermStartDateMutation.isPending ? 'Applying…' : 'Apply to class'}
                  </button>
                </div>
              )}
              <div className="report-preview-toolbar">
                <p className="cell-muted">
                  {selectedClass?.name} — {selectedTerm?.name} — {selectedAcademicYear?.name}
                  {mode === 'bulk' && ` — ${reportCards.length} student${reportCards.length === 1 ? '' : 's'}`}
                </p>
                <div className="row-actions">
                  {mode === 'single' && (
                    <>
                      <button type="button" onClick={handleManageRemarks}>Manage remarks</button>
                      <button
                        type="button"
                        onClick={() => publishMutation.mutate(selectedReportCard.student.id)}
                        disabled={publishMutation.isPending || selectedReportCard.status === 'PUBLISHED'}
                      >
                        {selectedReportCard.status === 'PUBLISHED' ? 'Published' : 'Publish'}
                      </button>
                    </>
                  )}
                  {mode === 'bulk' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: 'Publish all report cards?',
                          message: 'Publish report cards for every student in this class? Parents will be able to view published cards once the parent portal is enabled.',
                          confirmLabel: 'Publish all',
                        });
                        if (ok) publishAllMutation.mutate();
                      }}
                      disabled={publishAllMutation.isPending}
                    >
                      {publishAllMutation.isPending ? 'Publishing…' : 'Publish all'}
                    </button>
                  )}
                  <button type="button" onClick={printReport}>Print</button>
                  <button type="button" onClick={handleDownload} disabled={exporting}>
                    {exporting ? 'Preparing PDF…' : 'Download PDF'}
                  </button>
                </div>
              </div>
              <div className="report-print-area">
                {mode === 'single' ? (
                  <ReportCardDocument
                    reportCard={selectedReportCard}
                    schoolName={user?.schoolName}
                    schoolLogoUrl={logoUrl}
                    schoolAddress={user?.schoolAddress}
                    schoolPhone={user?.schoolPhone}
                    schoolEmail={user?.schoolEmail}
                    className={selectedClass?.name}
                    termName={selectedTerm?.name}
                    academicYearName={selectedAcademicYear?.name}
                    termStartDate={selectedTerm?.startDate}
                    termEndDate={selectedTerm?.endDate}
                    caWeight={gradingSettings?.caWeight}
                    examWeight={gradingSettings?.examWeight}
                    gradeBands={gradingSettings?.gradeBands}
                    bestAggregateSubjectCount={gradingSettings?.bestAggregateSubjectCount}
                    headteacherSignatureUrl={signatureUrl}
                    brandColor={brandColor}
                    brandColorSecondary={brandColorSecondary}
                    promotedToClassName={promotedToClassName}
                    qrDataUrl={qrDataUrl}
                    history={history}
                  />
                ) : (
                  reportCards.map((rc) => (
                    <div key={rc.student.id} style={{ breakAfter: 'page' }}>
                      <ReportCardDocument
                        reportCard={rc}
                        schoolName={user?.schoolName}
                        schoolLogoUrl={logoUrl}
                        schoolAddress={user?.schoolAddress}
                        schoolPhone={user?.schoolPhone}
                        schoolEmail={user?.schoolEmail}
                        className={selectedClass?.name}
                        termName={selectedTerm?.name}
                        academicYearName={selectedAcademicYear?.name}
                        termStartDate={selectedTerm?.startDate}
                        termEndDate={selectedTerm?.endDate}
                        caWeight={gradingSettings?.caWeight}
                        examWeight={gradingSettings?.examWeight}
                        gradeBands={gradingSettings?.gradeBands}
                    bestAggregateSubjectCount={gradingSettings?.bestAggregateSubjectCount}
                        headteacherSignatureUrl={signatureUrl}
                        brandColor={brandColor}
                        brandColorSecondary={brandColorSecondary}
                        promotedToClassName={rc.promotedToClassId ? allClasses.find((c) => c.id === rc.promotedToClassId)?.name : null}
                      />
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
