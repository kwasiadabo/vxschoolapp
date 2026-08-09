import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchRatingGrid, saveRating, confirmRatings, reopenRatings } from './api';
import { fetchAcademicYears, fetchTerms, fetchLevels, fetchClasses } from '../academic/api';
import { fetchMyClasses } from '../attendance/api';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, StarIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];
const RATING_OPTIONS = [
  { value: 'BEGINNING', label: 'Beginning' },
  { value: 'DEVELOPING', label: 'Developing' },
  { value: 'PROFICIENT', label: 'Proficient' },
  { value: 'EXCELLING', label: 'Excelling' },
];

// Activities only exist for Pre-school (Nursery/KG category codes, unchanged
// internally — see ActivitiesSetupPage.jsx and reportCards/service.js's
// isEarlyYearsCategory) — duplicated locally rather than shared since it's a
// small constant, same convention as resolveGrade being duplicated between
// assessment/service.js and reportCards/service.js.
const EARLY_YEARS_CATEGORIES = ['NURSERY', 'KG'];

// Ratings are class-teacher scoped, like the attendance register and report
// cards — Pre-school activities aren't taught by a per-subject teacher, so
// there's no subject dimension here (unlike ExamScorePage).
export function ActivityRatingPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const { hasRole } = useAuth();
  const isSchoolAdmin = hasRole('SCHOOL_ADMIN');

  const [academicYearId, setAcademicYearId] = useState('');
  const [termId, setTermId] = useState('');
  const [levelId, setLevelId] = useState('');
  const [classId, setClassId] = useState('');
  const [search, setSearch] = useState('');

  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', academicYearId],
    queryFn: () => fetchTerms(academicYearId),
    enabled: !!academicYearId,
  });
  const { data: levels = EMPTY_ARRAY } = useQuery({ queryKey: ['levels'], queryFn: fetchLevels });
  const { data: myClasses, isLoading: myClassesLoading } = useQuery({
    queryKey: ['attendance-my-classes'], queryFn: fetchMyClasses,
  });
  // GET /classes has no role restriction — fetched unconditionally (not just
  // when unrestricted, unlike ReportCardPage/ExamScorePage) because it's also
  // needed here to tell which of a restricted teacher's own classes fall in
  // the selected level, since attendance/my-classes doesn't carry levelId.
  const { data: allClasses = EMPTY_ARRAY } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });

  const earlyYearsLevels = useMemo(
    () => levels.filter((l) => EARLY_YEARS_CATEGORIES.includes(l.category)),
    [levels],
  );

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

  useEffect(() => {
    if (!levelId && earlyYearsLevels.length > 0) setLevelId(earlyYearsLevels[0].id);
  }, [earlyYearsLevels, levelId]);

  // A level switch narrows which classes are valid — clear a class
  // selection that's no longer in scope, same guard convention as
  // AssessmentGridPage's class/subject narrowing.
  useEffect(() => {
    setClassId('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelId]);

  const unrestricted = !!myClasses?.unrestricted;
  const myClassIds = useMemo(() => new Set((myClasses?.classes || []).map((c) => c.id)), [myClasses]);
  const noAnyClasses = !myClassesLoading && !unrestricted && myClassIds.size === 0;

  const classOptions = useMemo(() => {
    const inLevel = allClasses.filter((c) => c.levelId === levelId);
    const scoped = unrestricted ? inLevel : inLevel.filter((c) => myClassIds.has(c.id));
    return scoped.map((c) => ({ id: c.id, name: c.name }));
  }, [allClasses, levelId, unrestricted, myClassIds]);

  const currentAcademicYear = academicYears.find((y) => y.id === academicYearId);
  const currentTerm = terms.find((t) => t.id === termId);

  const gridEnabled = !!classId && !!termId;
  const gridQueryKey = ['activity-rating-grid', classId, termId];
  const { data: grid, isLoading: gridLoading, error: gridError } = useQuery({
    queryKey: gridQueryKey,
    queryFn: () => fetchRatingGrid({ classId, termId }),
    enabled: gridEnabled,
    retry: false,
  });

  useEffect(() => {
    if (gridError) toast.error(getErrorMessage(gridError, 'You cannot access this class.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridError]);

  const students = grid?.students || EMPTY_ARRAY;
  const activities = grid?.activities || EMPTY_ARRAY;
  const ratings = grid?.ratings || {};
  const allConfirmed = !!grid?.allConfirmed;

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return students;
    return students.filter((s) => s.fullName.toLowerCase().includes(query));
  }, [students, search]);

  // Activities grouped by domain, each domain's column span carried along
  // so the header row can render one merged domain cell per group.
  const domainGroups = useMemo(() => {
    const byDomain = new Map();
    activities.forEach((activity) => {
      if (!byDomain.has(activity.domain)) byDomain.set(activity.domain, []);
      byDomain.get(activity.domain).push(activity);
    });
    return [...byDomain.entries()];
  }, [activities]);

  const saveMutation = useMutation({
    mutationFn: saveRating,
    onSuccess: (savedRow, variables) => {
      queryClient.setQueryData(gridQueryKey, (prev) => {
        if (!prev) return prev;
        const studentRatings = { ...(prev.ratings[variables.studentId] || {}) };
        studentRatings[variables.activityId] = {
          rating: savedRow.rating, status: savedRow.status, recordedByName: savedRow.recordedByName,
        };
        return { ...prev, ratings: { ...prev.ratings, [variables.studentId]: studentRatings } };
      });
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save rating.')),
  });

  const confirmMutation = useMutation({
    mutationFn: confirmRatings,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: gridQueryKey });
      toast.success(`Confirmed ${result.confirmedCount} rating${result.confirmedCount === 1 ? '' : 's'} — now locked.`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to confirm ratings.')),
  });

  const reopenMutation = useMutation({
    mutationFn: reopenRatings,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: gridQueryKey });
      toast.success(`Reopened ${result.reopenedCount} rating${result.reopenedCount === 1 ? '' : 's'} for editing.`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to reopen ratings.')),
  });

  const handleRatingChange = (studentId, activityId, rating) => {
    if (!rating) return;
    saveMutation.mutate({
      activityId, classId, termId, studentId, rating,
    });
  };

  const handleConfirm = async () => {
    const ok = await confirm({
      title: 'Confirm and lock activity ratings?',
      message: 'Ratings will no longer be editable until a school admin reopens them.',
      confirmLabel: 'Confirm & Lock',
    });
    if (!ok) return;
    confirmMutation.mutate({ classId, termId });
  };

  const handleReopen = async () => {
    const ok = await confirm({
      title: 'Reopen these ratings?',
      message: 'Teachers will be able to edit ratings again for this class and term.',
      confirmLabel: 'Reopen',
    });
    if (!ok) return;
    reopenMutation.mutate({ classId, termId });
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><StarIcon /></span>
        <div className="page-header-text">
          <h2>Activity Ratings</h2>
          <p className="page-subhead">
            Rate each student on the developmental activities set up for their level. Confirm once done so the ratings can
            appear on report cards — confirming locks the class&apos;s entries for the term, and a school admin can
            reopen them if a correction is needed afterward.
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

      {noAnyClasses ? (
        <p className="cell-muted">
          You are not registered as the class teacher for any class yet. Contact your school administrator to get
          assigned before you can record ratings.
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
                <label htmlFor="activity-rating-level">Level</label>
                <select id="activity-rating-level" value={levelId} onChange={(e) => setLevelId(e.target.value)}>
                  <option value="" disabled>Select level</option>
                  {earlyYearsLevels.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="activity-rating-class">Class</label>
                <select
                  id="activity-rating-class"
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  disabled={!levelId}
                >
                  <option value="" disabled>Select class</option>
                  {classOptions.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="activity-rating-search">Search</label>
                <input
                  id="activity-rating-search"
                  className="filter-search"
                  placeholder="Search by student name"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
          </PageCard.Header>

          <PageCard.Body flush>
            {levelId && classOptions.length === 0 ? (
              <p className="cell-muted" style={{ padding: '24px' }}>
                {unrestricted
                  ? 'No classes have been set up for this level yet.'
                  : "You aren't the class teacher for any class in this level."}
              </p>
            ) : !gridEnabled ? (
              <p className="cell-muted" style={{ padding: '24px' }}>Select a term and class to record ratings.</p>
            ) : gridError ? (
              <p className="cell-muted" style={{ padding: '24px' }}>{getErrorMessage(gridError, 'You cannot access this class.')}</p>
            ) : gridLoading ? (
              <p style={{ padding: '24px' }}>Loading…</p>
            ) : activities.length === 0 ? (
              <p className="cell-muted" style={{ padding: '24px' }}>
                No activities have been set up for {grid?.levelName || 'this level'} yet. Ask a school admin to set them
                up under Pre-school Activities first.
              </p>
            ) : (
              <div>
                <div className="page-header-row" style={{ padding: '16px 24px' }}>
                  <p className="cell-muted">
                    {grid?.levelName}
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
                        disabled={confirmMutation.isPending || Object.keys(ratings).length === 0}
                      >
                        {confirmMutation.isPending ? 'Confirming…' : 'Confirm & Lock'}
                      </button>
                    )}
                  </div>
                </div>
                <div className="table-scroll">
                  <table className="fee-grid">
                    <thead>
                      <tr>
                        <th rowSpan={2}>Student</th>
                        {domainGroups.map(([domain, domainActivities]) => (
                          <th key={domain} colSpan={domainActivities.length}>{domain}</th>
                        ))}
                      </tr>
                      <tr>
                        {activities.map((activity) => (
                          <th key={activity.id} title={activity.description || undefined}>{activity.name}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStudents.map((student) => (
                        <tr key={student.id}>
                          <td>{student.fullName}</td>
                          {activities.map((activity) => {
                            const saved = ratings[student.id]?.[activity.id];
                            const rowConfirmed = saved?.status === 'CONFIRMED';
                            return (
                              <td key={activity.id}>
                                <select
                                  value={saved?.rating || ''}
                                  disabled={rowConfirmed}
                                  onChange={(e) => handleRatingChange(student.id, activity.id, e.target.value)}
                                >
                                  <option value="">—</option>
                                  {RATING_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                  ))}
                                </select>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                      {filteredStudents.length === 0 && (
                        <tr>
                          <td colSpan={activities.length + 1} className="cell-muted">No students match this search.</td>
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
