import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { fetchMyAssignments, fetchExamGrid } from './api';
import { fetchAcademicYears, fetchTerms, fetchClasses } from '../academic/api';
import { fetchSubjects } from '../subjects/api';
import { MarkSheetReportDocument } from './MarkSheetReportDocument';
import { generateMarkSheetPdf, loadImageAsDataUrl } from './markSheetPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { ChevronIcon, MarkSheetIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];
const EMPTY_OBJECT = {};

// Printing reuses the shared "printing-document" print mechanism (see
// index.css's @media print block) — for a page-level report it reveals
// .report-print-area rather than a modal.
function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

// Standard competition ranking (ties share a position, e.g. 1, 1, 3) —
// students with no saved total yet are listed after the ranked ones,
// alphabetically, with no position.
function rankStudents(students, examScores) {
  const withScores = students.map((s) => ({ ...s, saved: examScores[s.id] || null }));
  const scored = withScores.filter((s) => s.saved).sort((a, b) => b.saved.totalScore - a.saved.totalScore);
  const unscored = withScores
    .filter((s) => !s.saved)
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  let position = 0;
  let previousScore = null;
  const ranked = scored.map((s, index) => {
    if (s.saved.totalScore !== previousScore) {
      position = index + 1;
      previousScore = s.saved.totalScore;
    }
    return {
      id: s.id,
      fullName: s.fullName,
      studentNumber: s.studentNumber,
      classworkScaled: s.saved.caScaled,
      examScaled: s.saved.examScaled,
      totalScore: s.saved.totalScore,
      position,
    };
  });

  const unranked = unscored.map((s) => ({
    id: s.id, fullName: s.fullName, studentNumber: s.studentNumber, classworkScaled: null, examScaled: null, totalScore: null, position: null,
  }));

  return [...ranked, ...unranked];
}

export function MarkSheetReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  // Pre-filled from the "Generate Mark Sheet" link on the Exam Scores page
  // (carries the scope the teacher was just working in); falls back to the
  // normal current-year/current-term defaulting below when absent.
  const [academicYearId, setAcademicYearId] = useState(() => searchParams.get('academicYearId') || '');
  const [termId, setTermId] = useState(() => searchParams.get('termId') || '');
  const [classId, setClassId] = useState(() => searchParams.get('classId') || '');
  const [subjectId, setSubjectId] = useState(() => searchParams.get('subjectId') || '');
  const [exporting, setExporting] = useState(false);

  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', academicYearId],
    queryFn: () => fetchTerms(academicYearId),
    enabled: !!academicYearId,
  });
  const { data: myAssignments, isLoading: myAssignmentsLoading } = useQuery({
    queryKey: ['assessment-my-assignments'], queryFn: fetchMyAssignments,
  });
  const { data: allClasses = EMPTY_ARRAY } = useQuery({
    queryKey: ['classes'],
    queryFn: () => fetchClasses(),
    enabled: !!myAssignments?.unrestricted,
  });
  const { data: allSubjects = EMPTY_ARRAY } = useQuery({
    queryKey: ['subjects'],
    queryFn: fetchSubjects,
    enabled: !!myAssignments?.unrestricted,
  });

  useEffect(() => {
    if (!academicYearId && academicYears.length > 0) {
      setAcademicYearId((academicYears.find((y) => y.isCurrent) || academicYears[0]).id);
    }
  }, [academicYears, academicYearId]);

  // Only clears termId on a genuine year change, not on the initial mount —
  // a pre-filled academicYearId+termId pair (from the query string) must
  // survive this effect's first run.
  const previousYearRef = useRef(academicYearId);
  useEffect(() => {
    if (previousYearRef.current !== academicYearId) setTermId('');
    previousYearRef.current = academicYearId;
  }, [academicYearId]);

  useEffect(() => {
    if (!termId && terms.length > 0) {
      setTermId((terms.find((t) => t.isCurrent) || terms[0]).id);
    }
  }, [terms, termId]);

  const unrestricted = !!myAssignments?.unrestricted;
  const assignments = myAssignments?.assignments || EMPTY_ARRAY;

  const classOptions = unrestricted
    ? allClasses.map((c) => ({ id: c.id, name: c.name }))
    : [...new Map(assignments.map((a) => [a.classId, { id: a.classId, name: a.className }])).values()];

  const subjectOptions = unrestricted
    ? allSubjects.map((s) => ({ id: s.id, name: s.name }))
    : assignments
      .filter((a) => a.classId === classId)
      .map((a) => ({ id: a.subjectId, name: a.subjectName }));

  // Guarded on myAssignmentsLoading — a pre-filled classId/subjectId must
  // not be wiped by this check firing before the assignments list (which
  // it validates against) has actually loaded.
  useEffect(() => {
    if (myAssignmentsLoading || unrestricted) return;
    if (classId && !assignments.some((a) => a.classId === classId)) {
      setClassId('');
      setSubjectId('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignments, unrestricted, myAssignmentsLoading]);

  useEffect(() => {
    if (myAssignmentsLoading || unrestricted) return;
    if (subjectId && !subjectOptions.some((s) => s.id === subjectId)) {
      setSubjectId('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, unrestricted, myAssignmentsLoading]);

  const noAssignments = !myAssignmentsLoading && !unrestricted && assignments.length === 0;

  const ready = !!classId && !!subjectId && !!termId;
  // retry: false — a 403 (not assigned to this class/subject, e.g. from a
  // hand-edited URL) won't resolve itself by retrying.
  const { data: grid, isLoading: gridLoading, error: gridError } = useQuery({
    queryKey: ['assessment-exam-grid', classId, subjectId, termId],
    queryFn: () => fetchExamGrid({ classId, subjectId, termId }),
    enabled: ready,
    retry: false,
  });

  useEffect(() => {
    if (gridError) toast.error(getErrorMessage(gridError, 'You cannot access this class/subject.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridError]);

  // Depends on `grid` itself (a stable react-query cache reference), not on
  // `grid?.students`/`grid?.examScores` with `|| []`/`|| {}` fallbacks — those
  // fallbacks are fresh object literals on every render while grid is still
  // loading, which would defeat the memo.
  const rankedStudents = useMemo(
    () => rankStudents(grid?.students || EMPTY_ARRAY, grid?.examScores || EMPTY_OBJECT),
    [grid],
  );

  const selectedAcademicYear = academicYears.find((y) => y.id === academicYearId);
  const selectedClass = classOptions.find((c) => c.id === classId);
  const selectedSubject = subjectOptions.find((s) => s.id === subjectId) || allSubjects.find((s) => s.id === subjectId);
  const selectedTerm = terms.find((t) => t.id === termId);
  const teacherName = grid?.assignedTeacher?.fullName || null;

  const logoUrl = user?.schoolLogoUrl || null;

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateMarkSheetPdf({
        students: rankedStudents,
        className: selectedClass?.name,
        subjectName: selectedSubject?.name,
        termName: selectedTerm?.name,
        academicYearName: selectedAcademicYear?.name,
        teacherName,
        schoolName: user?.schoolName,
        logoDataUrl,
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
        <span className="page-header-icon" aria-hidden="true"><MarkSheetIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Mark Sheet</h2>
          <p className="page-subhead">
            Generate a printable, downloadable mark sheet for a class and subject, ranked by total score. Pick the
            academic year, term, class, and subject first — the sheet reflects whatever&apos;s currently entered for
            that combination, confirmed or not.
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

      {noAssignments ? (
        <p className="cell-muted">
          You have not been assigned as the teacher for any class or subject yet. Contact your school administrator
          to get assigned before you can view mark sheets.
        </p>
      ) : (
      <>
      <div className="fee-amount-scope-row">
        <div className="form-field">
          <label htmlFor="mark-sheet-year">Academic year</label>
          <select id="mark-sheet-year" value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)}>
            <option value="" disabled>Select year</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="mark-sheet-term">Term</label>
          <select id="mark-sheet-term" value={termId} onChange={(e) => setTermId(e.target.value)} disabled={!academicYearId}>
            <option value="" disabled>Select term</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}{t.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="mark-sheet-class">Class</label>
          <select id="mark-sheet-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="" disabled>Select class</option>
            {classOptions.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="mark-sheet-subject">Subject</label>
          <select
            id="mark-sheet-subject"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            disabled={!unrestricted && !classId}
          >
            <option value="" disabled>Select subject</option>
            {subjectOptions.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      {!ready ? (
        <p className="cell-muted">Select a term, class, and subject to see the mark sheet.</p>
      ) : gridError ? (
        <p className="cell-muted">{getErrorMessage(gridError, 'You cannot access this class/subject.')}</p>
      ) : gridLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          <div className="report-preview-toolbar">
            <p className="cell-muted">
              {selectedClass?.name} — {selectedSubject?.name} — {selectedTerm?.name} — {selectedAcademicYear?.name}
            </p>
            <div className="row-actions">
              <button type="button" onClick={printReport}>Print</button>
              <button type="button" onClick={handleDownload} disabled={exporting}>
                {exporting ? 'Preparing PDF…' : 'Download PDF'}
              </button>
            </div>
          </div>
          <div className="report-print-area">
            <MarkSheetReportDocument
              students={rankedStudents}
              className={selectedClass?.name}
              subjectName={selectedSubject?.name}
              termName={selectedTerm?.name}
              academicYearName={selectedAcademicYear?.name}
              teacherName={teacherName}
              schoolName={user?.schoolName}
              logoSrc={logoUrl}
            />
          </div>
        </>
      )}
      </>
      )}
    </div>
  );
}
