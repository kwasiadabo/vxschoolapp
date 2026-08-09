import { useEffect, useMemo, useState } from 'react';
import {
  useMutation, useQueries, useQuery, useQueryClient,
} from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  fetchMyAssignments, fetchExamGrid, saveExamScore, updateExamScoreEffort, confirmExamScores, reopenExamScores, fetchGradingSettings,
} from './api';
import { fetchAcademicYears, fetchTerms, fetchClasses } from '../academic/api';
import { fetchSubjects } from '../subjects/api';
import { EFFORT_GRADES } from '../reportCards/behaviorFields';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, ExamPaperIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];
const EMPTY_OBJECT = {};
// Sensible values while /grading-settings is still loading — immediately
// replaced by the school's actual configured weights, never persisted.
const DEFAULT_CA_WEIGHT = 0.3;
const DEFAULT_EXAM_WEIGHT = 0.7;

// RAW: marks are typed on a common 0-100 scale for both fields, and each is
// scaled down to its weighted contribution. WEIGHTED: marks are typed as the
// final weighted contribution directly (already within the school's
// configured CA/exam weight ceiling), no scaling applied. The teacher picks
// explicitly via the toggle below — nothing here guesses which convention a
// number is in, matching the backend's validators.js/service.js exactly so
// the two can't drift.
function scaleForMode(value, entryMode, weight) {
  return entryMode === 'RAW' ? value * weight : value;
}

export function ExamScorePage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasRole } = useAuth();
  const isSchoolAdmin = hasRole('SCHOOL_ADMIN');

  const [academicYearId, setAcademicYearId] = useState('');
  const [termId, setTermId] = useState('');
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [search, setSearch] = useState('');
  const [entryMode, setEntryMode] = useState('RAW');
  const [classworkDrafts, setClassworkDrafts] = useState({});
  const [examDrafts, setExamDrafts] = useState({});
  const [effortDrafts, setEffortDrafts] = useState({});

  const { data: gradingSettings } = useQuery({ queryKey: ['grading-settings'], queryFn: fetchGradingSettings });
  const caWeight = gradingSettings?.caWeight ?? DEFAULT_CA_WEIGHT;
  const examWeight = gradingSettings?.examWeight ?? DEFAULT_EXAM_WEIGHT;
  // COMPUTED: the classwork figure is worked out automatically from the
  // Classwork + Project score grids (see Grading Settings) rather than typed
  // in here — it's always a plain 0-100 percentage, independent of the
  // RAW/WEIGHTED toggle below, which in that mode only governs the exam mark.
  const classworkComputed = gradingSettings?.classworkSourceMode === 'COMPUTED';
  const classworkMax = entryMode === 'RAW' ? 100 : Math.round(caWeight * 100);
  const examMax = entryMode === 'RAW' ? 100 : Math.round(examWeight * 100);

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

  useEffect(() => {
    setTermId('');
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

  useEffect(() => {
    if (!unrestricted && subjectId && !subjectOptions.some((s) => s.id === subjectId)) {
      setSubjectId('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, unrestricted]);

  // Guards a stale/leftover class selection for a restricted TEACHER — e.g.
  // their assignments finish loading after a class was already picked, or
  // an assignment was revoked since. The dropdown itself only ever offers
  // in-scope classes, but this is the backstop that keeps state honest.
  useEffect(() => {
    if (!unrestricted && classId && !assignments.some((a) => a.classId === classId)) {
      setClassId('');
      setSubjectId('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignments, unrestricted]);

  const noAssignments = !myAssignmentsLoading && !unrestricted && assignments.length === 0;

  // Locked to the current academic year/term — no picker; this page is for
  // day-to-day mark entry, not historical record-keeping (Mark Sheet, which
  // does need to look at past terms, keeps its own picker).
  const currentAcademicYear = academicYears.find((y) => y.id === academicYearId);
  const currentTerm = terms.find((t) => t.id === termId);

  const gridEnabled = !!classId && !!subjectId && !!termId;
  const gridQueryKey = ['assessment-exam-grid', classId, subjectId, termId];
  // isLoading (not isFetching) — true only before this scope has ever
  // loaded, so saving a row (which patches the cache below, not
  // invalidates it) never blanks the table back to a "Loading…" flash.
  // retry: false — a 403 (not assigned to this class/subject) won't resolve
  // itself by retrying, so don't delay the access-denied message.
  const { data: grid, isLoading: gridLoading, error: gridError } = useQuery({
    queryKey: gridQueryKey,
    queryFn: () => fetchExamGrid({ classId, subjectId, termId }),
    enabled: gridEnabled,
    retry: false,
  });

  useEffect(() => {
    if (gridError) toast.error(getErrorMessage(gridError, 'You cannot access this class/subject.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridError]);

  const students = grid?.students || EMPTY_ARRAY;
  // Stable empty-object fallbacks matter here, not just style — these feed a
  // useEffect dependency array below, and a fresh `{}` literal on every
  // render (while `grid` is still undefined, e.g. before scope is selected)
  // never lets that effect's dependency comparison settle, causing a
  // render/effect/setState loop ("Maximum update depth exceeded").
  const examScores = grid?.examScores || EMPTY_OBJECT;
  const allConfirmed = !!grid?.allConfirmed;
  // studentId -> { classworkAverage, projectAverage, blended } — only
  // populated by the server when classworkComputed is true.
  const computedClasswork = grid?.computedClasswork || EMPTY_OBJECT;

  // The single source of truth for "what does this student's classwork
  // figure currently read as," in computed mode — a fresh blend if the
  // Classwork/Project grids have any scores yet, else whatever was last
  // persisted on a saved exam score row, else null (shown as "—").
  const getComputedClasswork = (studentId) => {
    const live = computedClasswork[studentId]?.blended;
    if (live !== undefined && live !== null) return live;
    const saved = examScores[studentId];
    return saved ? saved.caPercent : null;
  };

  // The roster is already ordered alphabetically by last name
  // (resolveRoster) — filtering preserves that order, no re-sort needed.
  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return students;
    return students.filter((s) => s.fullName.toLowerCase().includes(query));
  }, [students, search]);

  // Academic Year Average column: every term's grid for this same
  // class/subject, fetched in parallel — the selected term's query key
  // matches gridQueryKey above, so react-query serves that one from cache
  // instead of double-fetching it.
  const termGridQueries = useQueries({
    queries: terms.map((term) => ({
      queryKey: ['assessment-exam-grid', classId, subjectId, term.id],
      queryFn: () => fetchExamGrid({ classId, subjectId, termId: term.id }),
      enabled: gridEnabled,
      retry: false,
    })),
  });
  const yearGridsLoading = gridEnabled && termGridQueries.some((q) => q.isLoading);

  // Sum of each student's Total across every term on record this academic
  // year, divided by the number of terms — a term with no saved score for
  // that student contributes 0, not a skip, so this reads as "average per
  // term this year," not "average of terms attempted."
  const yearAverageByStudentId = useMemo(() => {
    if (terms.length === 0) return EMPTY_OBJECT;
    const map = {};
    students.forEach((student) => {
      const total = termGridQueries.reduce((sum, q) => {
        const score = q.data?.examScores?.[student.id]?.totalScore;
        return sum + (typeof score === 'number' ? score : 0);
      }, 0);
      map[student.id] = total / terms.length;
    });
    return map;
  }, [students, termGridQueries, terms.length]);

  // Reseed on a scope switch or after a refetch — a fresh editing session,
  // same convention as the classwork/project grid.
  useEffect(() => {
    const nextClasswork = {};
    const nextExam = {};
    const nextEffort = {};
    students.forEach((student) => {
      const saved = examScores[student.id];
      if (saved) {
        nextClasswork[student.id] = String(saved.caPercent);
        nextExam[student.id] = String(saved.examRaw);
        nextEffort[student.id] = saved.effort || '';
      }
    });
    setClassworkDrafts(nextClasswork);
    setExamDrafts(nextExam);
    setEffortDrafts(nextEffort);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [students, examScores]);

  // Patches the cached row with the server's authoritative (freshly
  // recomputed) values instead of invalidating and refetching — a refetch
  // briefly clears `data`, which blanked the whole table back to a
  // "Loading…" flash on every single row save.
  const saveMutation = useMutation({
    mutationFn: saveExamScore,
    onSuccess: (savedRow) => {
      queryClient.setQueryData(gridQueryKey, (prev) => (prev ? {
        ...prev,
        examScores: {
          ...prev.examScores,
          [savedRow.studentId]: {
            examRaw: Number(savedRow.examRaw),
            caPercent: Number(savedRow.caPercent),
            caScaled: Number(savedRow.caScaled),
            examScaled: Number(savedRow.examScaled),
            totalScore: Number(savedRow.totalScore),
            // saveExamScore never touches effort unless explicitly told to
            // (see assessment/service.js) — savedRow.effort still reflects
            // whatever was last set via the Effort select below, so this
            // must be carried forward rather than dropped from the cache.
            effort: savedRow.effort || null,
            updatedAt: savedRow.updatedAt,
            recordedByName: savedRow.recordedByName,
          },
        },
      } : prev));
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to save exam score.'));
    },
  });

  // Effort has its own save path (assessment/service.js#updateExamScoreEffort)
  // — deliberately not folded into saveMutation above, which recomputes
  // score fields from RAW/WEIGHTED marks that an effort-only change has no
  // context for.
  const effortMutation = useMutation({
    mutationFn: updateExamScoreEffort,
    onSuccess: (savedRow) => {
      queryClient.setQueryData(gridQueryKey, (prev) => (prev && prev.examScores[savedRow.studentId] ? {
        ...prev,
        examScores: {
          ...prev.examScores,
          [savedRow.studentId]: { ...prev.examScores[savedRow.studentId], effort: savedRow.effort || null },
        },
      } : prev));
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to save effort grade.'));
    },
  });

  const handleEffortChange = (studentId, value) => {
    setEffortDrafts((prev) => ({ ...prev, [studentId]: value }));
    effortMutation.mutate({
      classId, subjectId, termId, studentId, effort: value || null,
    });
  };

  // Fired on blur of either the classwork or exam cell — the two fields
  // share one saved row, so every save sends both current values (falling
  // back to 0 for whichever one hasn't been entered yet).
  const handleScoreBlur = (studentId) => {
    const saved = examScores[studentId];
    if (saved?.status === 'CONFIRMED') return; // inputs are disabled too; this is defense in depth
    const examDraft = examDrafts[studentId];

    // In computed mode there's no classwork input to compare against, so
    // only the exam draft can trigger a save.
    if (classworkComputed) {
      const savedExam = saved ? String(saved.examRaw) : '';
      if ((examDraft || '') === savedExam) return;
      const examRaw = examDraft === undefined || examDraft === '' ? 0 : Number(examDraft);
      if (Number.isNaN(examRaw) || examRaw < 0 || examRaw > examMax) {
        toast.error(`Exam mark must be between 0 and ${examMax} in ${entryMode === 'RAW' ? 'raw' : 'weighted'} mode.`);
        return;
      }
      // The server recomputes and ignores this classworkRaw — sent only to
      // satisfy the save endpoint's required field, using the best value we
      // have on hand for an accurate optimistic total.
      const computed = getComputedClasswork(studentId);
      saveMutation.mutate({
        classId, subjectId, termId, studentId, classworkRaw: computed ?? 0, examRaw, entryMode,
      });
      return;
    }

    const classworkDraft = classworkDrafts[studentId];
    const savedClasswork = saved ? String(saved.caPercent) : '';
    const savedExam = saved ? String(saved.examRaw) : '';
    if ((classworkDraft || '') === savedClasswork && (examDraft || '') === savedExam) return;

    const classworkRaw = classworkDraft === undefined || classworkDraft === '' ? 0 : Number(classworkDraft);
    const examRaw = examDraft === undefined || examDraft === '' ? 0 : Number(examDraft);
    // Flag and refuse to save an out-of-range mark rather than silently
    // scaling or clamping it — the teacher picked the entry mode, so an
    // over-max figure is a mistake to fix, not something to guess at.
    if (Number.isNaN(classworkRaw) || classworkRaw < 0 || classworkRaw > classworkMax) {
      toast.error(`Classwork mark must be between 0 and ${classworkMax} in ${entryMode === 'RAW' ? 'raw' : 'weighted'} mode.`);
      return;
    }
    if (Number.isNaN(examRaw) || examRaw < 0 || examRaw > examMax) {
      toast.error(`Exam mark must be between 0 and ${examMax} in ${entryMode === 'RAW' ? 'raw' : 'weighted'} mode.`);
      return;
    }
    saveMutation.mutate({
      classId, subjectId, termId, studentId, classworkRaw, examRaw, entryMode,
    });
  };

  const handleGenerateMarkSheet = () => {
    const params = new URLSearchParams({
      academicYearId, termId, classId, subjectId,
    });
    navigate(`/admin/assessment/reports/mark-sheet?${params.toString()}`);
  };

  // Confirm/reopen touch every row in the scope at once, unlike a per-cell
  // save — a full refetch (not a cache patch) is the simplest way to pick up
  // every row's new status/confirmedByName correctly, and a brief loading
  // moment is expected for a deliberate, infrequent action like this.
  const confirmMutation = useMutation({
    mutationFn: confirmExamScores,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: gridQueryKey });
      toast.success(`Confirmed ${result.confirmedCount} student${result.confirmedCount === 1 ? '' : 's'} — marks are now locked.`);
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to confirm exam scores.'));
    },
  });

  const reopenMutation = useMutation({
    mutationFn: reopenExamScores,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: gridQueryKey });
      toast.success(`Reopened ${result.reopenedCount} student${result.reopenedCount === 1 ? '' : 's'} for editing.`);
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to reopen exam scores.'));
    },
  });

  const handleConfirm = async () => {
    const ok = await confirm({
      title: 'Confirm and lock exam scores?',
      message: 'Marks will no longer be editable until a school admin reopens them.',
      confirmLabel: 'Confirm & Lock',
    });
    if (!ok) return;
    confirmMutation.mutate({ classId, subjectId, termId });
  };

  const handleReopen = async () => {
    const ok = await confirm({
      title: 'Reopen this exam sheet?',
      message: 'Teachers will be able to edit marks again for this class and subject.',
      confirmLabel: 'Reopen',
    });
    if (!ok) return;
    reopenMutation.mutate({ classId, subjectId, termId });
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><ExamPaperIcon /></span>
        <div className="page-header-text">
          <h2>Exam Scores</h2>
          <p className="page-subhead">
            Enter each student&apos;s classwork mark and terminal exam mark. Choose how you&apos;re entering marks below —
            a mark outside the selected mode&apos;s range is flagged so you can fix it, rather than being guessed at.
            Raw mode takes marks out of 100 and applies the term&apos;s weighting for you; weighted mode expects the
            mark already scaled to its share of the total.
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
          <div className="form-field">
            <label id="entry-mode-label">Mark entry mode</label>
            <div className="radio-option-group" role="radiogroup" aria-labelledby="entry-mode-label">
              <label className={`radio-option${entryMode === 'RAW' ? ' active' : ''}`}>
                <input
                  type="radio"
                  name="entry-mode"
                  value="RAW"
                  checked={entryMode === 'RAW'}
                  onChange={() => setEntryMode('RAW')}
                />
                <span className="radio-option-body">
                  <span className="radio-option-label">Raw marks</span>
                  <span className="radio-option-hint">
                    Out of 100, auto-scaled to {Math.round(caWeight * 100)}% / {Math.round(examWeight * 100)}%
                  </span>
                </span>
              </label>
              <label className={`radio-option${entryMode === 'WEIGHTED' ? ' active' : ''}`}>
                <input
                  type="radio"
                  name="entry-mode"
                  value="WEIGHTED"
                  checked={entryMode === 'WEIGHTED'}
                  onChange={() => setEntryMode('WEIGHTED')}
                />
                <span className="radio-option-body">
                  <span className="radio-option-label">Weighted marks</span>
                  <span className="radio-option-hint">
                    Out of {Math.round(caWeight * 100)} / {Math.round(examWeight * 100)}, entered directly
                  </span>
                </span>
              </label>
            </div>
            {classworkComputed && (
              <p className="form-field-hint">
                Classwork is computed automatically from the Classwork and Project score grids (see Grading Settings),
                so this choice only affects how the exam mark is entered below.
              </p>
            )}
          </div>
        </PageCard.Body>
      </PageCard>

      {noAssignments ? (
        <p className="cell-muted">
          You have not been assigned as the teacher for any class or subject yet. Contact your school administrator
          to get assigned before you can record marks.
        </p>
      ) : (
      <PageCard>
        <PageCard.Header>
          <div className="fee-amount-scope-row">
            <div className="form-field">
              <label>Academic year</label>
              <p className="form-field-static">{currentAcademicYear?.name || '—'}</p>
            </div>
            <div className="form-field">
              <label>Term</label>
              <p className="form-field-static">{currentTerm?.name || '—'}</p>
            </div>
            <div className="form-field">
              <label htmlFor="exam-class">Class</label>
              <select id="exam-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="" disabled>Select class</option>
                {classOptions.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="exam-subject">Subject</label>
              <select
                id="exam-subject"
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
            <div className="form-field">
              <label htmlFor="exam-search">Search</label>
              <input
                id="exam-search"
                className="filter-search"
                placeholder="Search by student name"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </PageCard.Header>

        <PageCard.Body>
          {!gridEnabled ? (
            <p className="cell-muted">Select a term, class, and subject to record exam scores.</p>
          ) : gridError ? (
            <p className="cell-muted">{getErrorMessage(gridError, 'You cannot access this class/subject.')}</p>
          ) : gridLoading ? (
            <p>Loading…</p>
          ) : (
            <div>
              <div className="page-header-row">
                <p className="cell-muted">
                  Teacher: {grid?.assignedTeacher?.fullName || 'Not yet assigned'}
                  {allConfirmed && <span className="fee-grid-category-badge">Confirmed</span>}
                </p>
                <div className="row-actions">
                  {allConfirmed ? (
                    isSchoolAdmin && (
                      <button type="button" onClick={handleReopen} disabled={reopenMutation.isPending}>
                        {reopenMutation.isPending ? 'Reopening…' : 'Reopen'}
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={handleConfirm}
                      disabled={confirmMutation.isPending || Object.keys(examScores).length === 0}
                    >
                      {confirmMutation.isPending ? 'Confirming…' : 'Confirm & Lock'}
                    </button>
                  )}
                  <button type="button" onClick={handleGenerateMarkSheet}>Generate Mark Sheet</button>
                </div>
              </div>
              <div className="table-scroll">
                <table className="fee-grid">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>{classworkComputed ? 'Classwork (computed)' : `Classwork (/${classworkMax})`}</th>
                      <th>Exam (/{examMax})</th>
                      <th>Total</th>
                      <th>Effort</th>
                      <th>Academic Year Avg</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((student) => {
                      const examDraft = examDrafts[student.id];
                      const examNum = examDraft === undefined || examDraft === '' ? null : Number(examDraft);
                      const examInvalid = examNum !== null && (Number.isNaN(examNum) || examNum > examMax);
                      const rowConfirmed = examScores[student.id]?.status === 'CONFIRMED';

                      const computedValue = classworkComputed ? getComputedClasswork(student.id) : null;
                      const componentAverages = computedClasswork[student.id];
                      const classworkAvgLabel = componentAverages?.classworkAverage != null
                        ? componentAverages.classworkAverage.toFixed(0) : '—';
                      const projectAvgLabel = componentAverages?.projectAverage != null
                        ? componentAverages.projectAverage.toFixed(0) : '—';
                      const classworkDraft = classworkDrafts[student.id];
                      const classworkNum = classworkComputed
                        ? computedValue
                        : (classworkDraft === undefined || classworkDraft === '' ? null : Number(classworkDraft));
                      const classworkInvalid = !classworkComputed
                        && classworkNum !== null && (Number.isNaN(classworkNum) || classworkNum > classworkMax);
                      const total = classworkNum !== null && examNum !== null && !classworkInvalid && !examInvalid
                        ? (classworkComputed ? classworkNum * caWeight : scaleForMode(classworkNum, entryMode, caWeight))
                          + scaleForMode(examNum, entryMode, examWeight)
                        : null;

                      return (
                        <tr key={student.id}>
                          <td>{student.fullName}</td>
                          <td>
                            {classworkComputed ? (
                              <div>
                                {computedValue === null ? (
                                  <span className="cell-muted">—</span>
                                ) : (
                                  <>
                                    {computedValue.toFixed(1)}
                                    <div className="cell-muted" style={{ fontSize: '0.8em' }}>
                                      CW {classworkAvgLabel} · PW {projectAvgLabel}
                                    </div>
                                  </>
                                )}
                              </div>
                            ) : (
                              <input
                                type="number"
                                min="0"
                                max={classworkMax}
                                step="0.01"
                                className="fee-grid-input"
                                aria-invalid={classworkInvalid}
                                disabled={rowConfirmed}
                                value={classworkDraft ?? ''}
                                onChange={(e) => setClassworkDrafts((prev) => ({ ...prev, [student.id]: e.target.value }))}
                                onBlur={() => handleScoreBlur(student.id)}
                              />
                            )}
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              max={examMax}
                              step="0.01"
                              className="fee-grid-input"
                              aria-invalid={examInvalid}
                              disabled={rowConfirmed}
                              value={examDraft ?? ''}
                              onChange={(e) => setExamDrafts((prev) => ({ ...prev, [student.id]: e.target.value }))}
                              onBlur={() => handleScoreBlur(student.id)}
                            />
                          </td>
                          <td className="cell-muted">
                            {classworkInvalid || examInvalid ? 'Fix mark above' : (total === null ? '—' : total.toFixed(1))}
                          </td>
                          <td>
                            <select
                              value={effortDrafts[student.id] ?? ''}
                              disabled={rowConfirmed || !examScores[student.id]}
                              title={!examScores[student.id] ? "Enter this student's marks first" : undefined}
                              onChange={(e) => handleEffortChange(student.id, e.target.value)}
                            >
                              <option value="">—</option>
                              {EFFORT_GRADES.map((grade) => (
                                <option key={grade} value={grade}>{grade}</option>
                              ))}
                            </select>
                          </td>
                          <td className="cell-muted">
                            {yearGridsLoading ? '…' : yearAverageByStudentId[student.id]?.toFixed(1) ?? '—'}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredStudents.length === 0 && (
                      <tr>
                        <td colSpan={6} className="cell-muted">No students match this search.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </PageCard.Body>
      </PageCard>
      )}
    </div>
  );
}
