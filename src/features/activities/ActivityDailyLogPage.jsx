import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchDailyLogGrid, saveDailyLogEntry } from './api';
import { fetchAcademicYears, fetchTerms, fetchLevels, fetchClasses } from '../academic/api';
import { fetchMyClasses } from '../attendance/api';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { Modal } from '../../components/Modal';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, DiaryIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];
const DAILY_RATING_OPTIONS = [
  { value: 'STRUGGLED', label: 'Struggled' },
  { value: 'NEEDS_SUPPORT', label: 'Needs Support' },
  { value: 'OKAY', label: 'Okay' },
  { value: 'GOOD', label: 'Good' },
  { value: 'EXCELLENT', label: 'Excellent' },
];
const DAILY_RATING_LABELS = Object.fromEntries(DAILY_RATING_OPTIONS.map((o) => [o.value, o.label]));

// Activities only exist for Pre-school (Nursery/KG category codes) — same
// convention duplicated locally as ActivityRatingPage.jsx.
const EARLY_YEARS_CATEGORIES = ['NURSERY', 'KG'];

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

// Class-teacher scoped, no confirm/lock step — a teacher can freely revise
// any day's entries, unlike the termly ActivityRatingPage.
export function ActivityDailyLogPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();
  const { hasRole } = useAuth();
  const isSchoolAdmin = hasRole('SCHOOL_ADMIN');

  const [academicYearId, setAcademicYearId] = useState('');
  const [termId, setTermId] = useState('');
  const [levelId, setLevelId] = useState('');
  const [classId, setClassId] = useState('');
  const [date, setDate] = useState(todayIso());
  const [search, setSearch] = useState('');
  const [editingCell, setEditingCell] = useState(null);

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

  const gridEnabled = !!classId && !!termId && !!date;
  const gridQueryKey = ['activity-daily-log-grid', classId, date];
  const { data: grid, isLoading: gridLoading, error: gridError } = useQuery({
    queryKey: gridQueryKey,
    queryFn: () => fetchDailyLogGrid({ classId, termId, date }),
    enabled: gridEnabled,
    retry: false,
  });

  useEffect(() => {
    if (gridError) toast.error(getErrorMessage(gridError, 'You cannot access this class.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridError]);

  const students = grid?.students || EMPTY_ARRAY;
  const activities = grid?.activities || EMPTY_ARRAY;
  const entries = grid?.entries || {};

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return students;
    return students.filter((s) => s.fullName.toLowerCase().includes(query));
  }, [students, search]);

  const domainGroups = useMemo(() => {
    const byDomain = new Map();
    activities.forEach((activity) => {
      if (!byDomain.has(activity.domain)) byDomain.set(activity.domain, []);
      byDomain.get(activity.domain).push(activity);
    });
    return [...byDomain.entries()];
  }, [activities]);

  const saveMutation = useMutation({
    mutationFn: saveDailyLogEntry,
    onSuccess: (savedRow, variables) => {
      queryClient.setQueryData(gridQueryKey, (prev) => {
        if (!prev) return prev;
        const studentEntries = { ...(prev.entries[variables.studentId] || {}) };
        studentEntries[variables.activityId] = {
          rating: savedRow.rating, note: savedRow.note, recordedByName: savedRow.recordedByName,
        };
        return { ...prev, entries: { ...prev.entries, [variables.studentId]: studentEntries } };
      });
      toast.success('Saved.');
      setEditingCell(null);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save entry.')),
  });

  const handleSave = ({ rating, note }) => {
    if (!rating || !editingCell) return;
    saveMutation.mutate({
      activityId: editingCell.activity.id,
      classId,
      termId,
      studentId: editingCell.student.id,
      date,
      rating,
      note: note.trim() || undefined,
    });
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><DiaryIcon /></span>
        <div className="page-header-text">
          <h2>Daily Activity Log</h2>
          <p className="page-subhead">
            Record how each child did on today&apos;s pre-school activities. Entries are visible to parents right away and
            can be corrected any time. Pick a date, then tap any cell to set a rating and an optional note for that child
            and activity — every activity shows for every child each day, so a blank cell just means it hasn&apos;t been
            recorded yet.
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
          assigned before you can record the daily log.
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
                <label htmlFor="daily-log-level">Level</label>
                <select id="daily-log-level" value={levelId} onChange={(e) => setLevelId(e.target.value)}>
                  <option value="" disabled>Select level</option>
                  {earlyYearsLevels.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="daily-log-class">Class</label>
                <select
                  id="daily-log-class"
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
                <label htmlFor="daily-log-date">Date</label>
                <DatePicker
                  id="daily-log-date"
                  value={date}
                  max={todayIso()}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="daily-log-search">Search</label>
                <input
                  id="daily-log-search"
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
              <p className="cell-muted" style={{ padding: '24px' }}>Select a class and date to record the daily log.</p>
            ) : gridError ? (
              <p className="cell-muted" style={{ padding: '24px' }}>{getErrorMessage(gridError, 'You cannot access this class.')}</p>
            ) : gridLoading ? (
              <p style={{ padding: '24px' }}>Loading…</p>
            ) : activities.length === 0 ? (
              <p className="cell-muted" style={{ padding: '24px' }}>
                No activities have been set up for {grid?.levelName || 'this level'} yet. Set them up under Pre-school
                Activities first{isSchoolAdmin ? '' : ' — you can do this yourself, or ask a school admin'}.
              </p>
            ) : (
              <div>
                <p className="cell-muted" style={{ padding: '16px 24px 0' }}>{grid?.levelName}</p>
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
                            const saved = entries[student.id]?.[activity.id];
                            return (
                              <td key={activity.id}>
                                <button
                                  type="button"
                                  className="fee-grid-apply-btn"
                                  onClick={() => setEditingCell({ student, activity })}
                                >
                                  {saved ? DAILY_RATING_LABELS[saved.rating] : '— Record'}
                                </button>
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

      <DailyLogEntryModal
        editingCell={editingCell}
        date={date}
        saved={editingCell ? entries[editingCell.student.id]?.[editingCell.activity.id] : null}
        onClose={() => setEditingCell(null)}
        onSave={handleSave}
        saving={saveMutation.isPending}
      />
    </div>
  );
}

function DailyLogEntryModal({
  editingCell, date, saved, onClose, onSave, saving,
}) {
  const [rating, setRating] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    setRating(saved?.rating || '');
    setNote(saved?.note || '');
  }, [editingCell, saved]);

  return (
    <Modal
      open={!!editingCell}
      onClose={onClose}
      title={editingCell ? `${editingCell.student.fullName} — ${editingCell.activity.name}` : ''}
    >
      {editingCell && (
        <form
          className="modal-form"
          onSubmit={(e) => {
            e.preventDefault();
            onSave({ rating, note });
          }}
        >
          <p className="cell-muted">{date}</p>
          <div className="form-field">
            <label htmlFor="daily-log-rating">Rating</label>
            <select id="daily-log-rating" value={rating} onChange={(e) => setRating(e.target.value)} required disabled={saving}>
              <option value="" disabled>Select rating</option>
              {DAILY_RATING_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="daily-log-note">Note (optional)</label>
            <textarea
              id="daily-log-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="Anything worth sharing with the parent?"
              disabled={saving}
            />
          </div>
          <div className="modal-actions">
            <button type="submit" disabled={!rating || saving}>{saving ? 'Saving…' : 'Save'}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}
