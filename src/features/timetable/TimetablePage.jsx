import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchClassTimetable, saveClassTimetable } from './api';
import { fetchClasses, fetchAcademicYears, fetchTerms } from '../academic/api';
import { fetchSubjects } from '../subjects/api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { ChevronIcon, GridIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];
const DAYS = [
  { value: 'MONDAY', label: 'Monday' },
  { value: 'TUESDAY', label: 'Tuesday' },
  { value: 'WEDNESDAY', label: 'Wednesday' },
  { value: 'THURSDAY', label: 'Thursday' },
  { value: 'FRIDAY', label: 'Friday' },
];

const FALLBACK_COLOR = '#2a78d6';

function cellKey(dayOfWeek, periodId) {
  return `${dayOfWeek}:${periodId}`;
}

export function TimetablePage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();

  const [classId, setClassId] = useState('');
  const [drafts, setDrafts] = useState({});
  const [view, setView] = useState('grid');
  const [academicYearId, setAcademicYearId] = useState('');

  const { data: classes = EMPTY_ARRAY } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });
  const { data: allSubjects = EMPTY_ARRAY } = useQuery({ queryKey: ['subjects'], queryFn: fetchSubjects });
  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', academicYearId],
    queryFn: () => fetchTerms(academicYearId),
    enabled: !!academicYearId,
  });

  // Display-only context, same "default to current" pattern as
  // AttendanceRegisterPage — the timetable itself isn't scoped by year/term
  // (it's one persistent grid per class, like Teacher Assignments), this is
  // just showing which year/term is currently running while you build it.
  useEffect(() => {
    if (!academicYearId && academicYears.length > 0) {
      setAcademicYearId((academicYears.find((y) => y.isCurrent) || academicYears[0]).id);
    }
  }, [academicYears, academicYearId]);

  const currentAcademicYear = academicYears.find((y) => y.id === academicYearId);
  const currentTerm = terms.find((t) => t.isCurrent) || terms[0];

  const queryKey = ['class-timetable', classId];
  const { data: timetable, isLoading } = useQuery({
    queryKey,
    queryFn: () => fetchClassTimetable(classId),
    enabled: !!classId,
  });

  const periods = timetable?.periods || EMPTY_ARRAY;
  const subjectTeachers = timetable?.subjectTeachers || EMPTY_ARRAY;
  const classTeachers = timetable?.classTeachers || EMPTY_ARRAY;
  const slots = timetable?.slots || EMPTY_ARRAY;

  const classTeacherNames = classTeachers.map((ct) => ct.Staff?.fullName).filter(Boolean).join(', ') || 'Not yet assigned';

  // Re-seed the draft grid from the server whenever a different class's
  // timetable loads — edits are local until Save, same shape as
  // AttendanceRegisterPage's `drafts` state. Each cell now carries both the
  // subject and whichever teacher (subject teacher or class teacher) is
  // actually on record for that slot.
  useEffect(() => {
    const next = {};
    slots.forEach((slot) => {
      next[cellKey(slot.dayOfWeek, slot.periodId)] = { subjectId: slot.subjectId, staffId: slot.staffId };
    });
    setDrafts(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timetable]);

  // A class can build a timetable as long as it has either subject teachers
  // (Teacher Assignments) or a class teacher who can cover slots directly —
  // only a class with neither has nothing to build from.
  const noTeachersAssigned = !!classId && !isLoading && subjectTeachers.length === 0 && classTeachers.length === 0;

  const saveMutation = useMutation({
    mutationFn: saveClassTimetable,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Timetable saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save timetable.')),
  });

  const subjectTeacherBySubjectId = useMemo(() => {
    const map = new Map();
    subjectTeachers.forEach((st) => map.set(st.subjectId, st));
    return map;
  }, [subjectTeachers]);

  // Every class teacher is a valid teacher-of-record for any slot (e.g. a
  // class teacher personally covering a period), in addition to that
  // subject's own designated subject teacher — mirrors the backend's
  // save-time validation in modules/timetable/service.js.
  const classTeacherOptions = useMemo(
    () => classTeachers.map((ct) => ({ staffId: ct.staffId, fullName: ct.Staff?.fullName })).filter((o) => o.fullName),
    [classTeachers],
  );

  const teacherOptionsForSubject = (subjectId) => {
    const subjectTeacher = subjectTeacherBySubjectId.get(subjectId);
    const options = [];
    if (subjectTeacher?.Staff?.fullName) {
      options.push({ staffId: subjectTeacher.staffId, fullName: subjectTeacher.Staff.fullName, isSubjectTeacher: true });
    }
    classTeacherOptions.forEach((ct) => {
      if (!options.some((o) => o.staffId === ct.staffId)) options.push({ ...ct, isSubjectTeacher: false });
    });
    return options;
  };

  // Subjects with their own subject teacher, plus — only when there's a
  // class teacher available to cover the rest — every other subject in the
  // school, so a class with no subject teachers assigned yet can still be
  // scheduled entirely off its class teacher.
  const subjectOptions = useMemo(() => {
    const options = subjectTeachers
      .filter((st) => st.Subject)
      .map((st) => ({ id: st.subjectId, name: st.Subject.name, teacherLabel: st.Staff?.fullName }));
    if (classTeacherOptions.length > 0) {
      const covered = new Set(options.map((o) => o.id));
      allSubjects.forEach((s) => {
        if (!covered.has(s.id)) options.push({ id: s.id, name: s.name, teacherLabel: null });
      });
    }
    return options;
  }, [subjectTeachers, classTeacherOptions, allSubjects]);

  const colorBySubjectId = useMemo(() => {
    const map = new Map();
    subjectTeachers.forEach((st) => map.set(st.subjectId, st.Subject?.color || FALLBACK_COLOR));
    allSubjects.forEach((s) => {
      if (!map.has(s.id)) map.set(s.id, s.color || FALLBACK_COLOR);
    });
    return map;
  }, [subjectTeachers, allSubjects]);

  const slotByCell = useMemo(() => {
    const map = new Map();
    slots.forEach((slot) => map.set(cellKey(slot.dayOfWeek, slot.periodId), slot));
    return map;
  }, [slots]);

  const setCellSubject = (dayOfWeek, periodId, subjectId) => {
    const key = cellKey(dayOfWeek, periodId);
    if (!subjectId) {
      setDrafts((prev) => ({ ...prev, [key]: null }));
      return;
    }
    // Defaults to the subject's own teacher if it has one, otherwise the
    // first available class teacher — the picker below lets it be
    // overridden to any of the class teachers instead.
    const defaultStaffId = teacherOptionsForSubject(subjectId)[0]?.staffId || null;
    setDrafts((prev) => ({ ...prev, [key]: { subjectId, staffId: defaultStaffId } }));
  };

  const setCellTeacher = (dayOfWeek, periodId, staffId) => {
    const key = cellKey(dayOfWeek, periodId);
    setDrafts((prev) => ({ ...prev, [key]: { ...prev[key], staffId } }));
  };

  const handleSave = () => {
    const entries = periods
      .filter((p) => !p.isBreak)
      .flatMap((period) => DAYS.map((day) => {
        const cell = drafts[cellKey(day.value, period.id)];
        return {
          dayOfWeek: day.value,
          periodId: period.id,
          subjectId: cell?.subjectId || null,
          staffId: cell?.staffId || null,
        };
      }))
      .filter((entry) => entry.subjectId);

    saveMutation.mutate({ classId, entries });
  };

  const showContent = !!classId && !isLoading && !noTeachersAssigned && periods.length > 0;

  return (
    <div>
      <div className={`page-header-card page-header-card-compact${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><GridIcon /></span>
        <div className="page-header-text">
          <h2>Timetable</h2>
          <p className="page-subhead">
            Build a class's weekly schedule from the subjects and teachers already set up in Teacher Assignments. Each
            period defaults to that subject's own teacher, but can be handed to one of the class's class teachers
            instead — a class teacher can also directly cover a subject that has no subject teacher assigned yet.
            Saving replaces the whole week for this class at once, and a teacher already booked into another class at
            the same day and period is blocked. Set up the bell schedule under Timetable Periods first if you
            haven&apos;t already.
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
          <label>Academic year</label>
          <p className="form-field-static">{currentAcademicYear?.name || '—'}</p>
        </div>
        <div className="form-field">
          <label>Term</label>
          <p className="form-field-static">{currentTerm?.name || '—'}</p>
        </div>
        <div className="form-field">
          <label htmlFor="timetable-class">Class</label>
          <select id="timetable-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">Select class</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        {!!classId && (
          <div className="form-field">
            <label>Class teacher</label>
            <p className="form-field-static">{classTeacherNames}</p>
          </div>
        )}
        <div className="page-header-actions">
          {showContent && (
            <div className="tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={view === 'grid'}
                className={`tab-button${view === 'grid' ? ' active' : ''}`}
                onClick={() => setView('grid')}
              >
                Grid
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === 'calendar'}
                className={`tab-button${view === 'calendar' ? ' active' : ''}`}
                onClick={() => setView('calendar')}
              >
                Calendar
              </button>
            </div>
          )}
          {showContent && view === 'grid' && (
            <button type="button" onClick={handleSave} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving…' : 'Save timetable'}
            </button>
          )}
        </div>
      </div>

      {!classId ? (
        <p className="cell-muted">Select a class to view or edit its timetable.</p>
      ) : isLoading ? (
        <p>Loading…</p>
      ) : noTeachersAssigned ? (
        <p className="cell-muted">
          This class has no subject teachers or class teacher assigned yet. Set at least one of them up in Teacher
          Assignments before building a timetable.
        </p>
      ) : periods.length === 0 ? (
        <p className="cell-muted">No timetable periods have been set up yet — add them under Timetable Periods first.</p>
      ) : view === 'grid' ? (
        <div className="table-scroll">
          <table className="fee-grid">
            <thead>
              <tr>
                <th>Period</th>
                {DAYS.map((day) => <th key={day.value}>{day.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {periods.map((period) => (
                <tr key={period.id}>
                  <td className="cell-muted">
                    {period.name}
                    <br />
                    <span className="cell-muted">{period.startTime}–{period.endTime}</span>
                  </td>
                  {period.isBreak ? (
                    <td colSpan={DAYS.length} className="cell-muted" style={{ textAlign: 'center' }}>
                      {period.name}
                    </td>
                  ) : (
                    DAYS.map((day) => {
                      const key = cellKey(day.value, period.id);
                      const cell = drafts[key] || {};
                      const teacherOptions = cell.subjectId ? teacherOptionsForSubject(cell.subjectId) : EMPTY_ARRAY;
                      const color = cell.subjectId ? colorBySubjectId.get(cell.subjectId) : null;
                      return (
                        <td
                          key={key}
                          className="timetable-grid-cell"
                          style={color ? { '--cell-color': color } : undefined}
                        >
                          <select
                            value={cell.subjectId || ''}
                            onChange={(e) => setCellSubject(day.value, period.id, e.target.value)}
                            disabled={saveMutation.isPending}
                          >
                            <option value="">— Free —</option>
                            {subjectOptions.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name} ({s.teacherLabel || 'class teacher'})
                              </option>
                            ))}
                          </select>
                          {cell.subjectId && (
                            teacherOptions.length > 1 ? (
                              <select
                                className="timetable-teacher-select"
                                value={cell.staffId || ''}
                                onChange={(e) => setCellTeacher(day.value, period.id, e.target.value)}
                                disabled={saveMutation.isPending}
                              >
                                {teacherOptions.map((opt) => (
                                  <option key={opt.staffId} value={opt.staffId}>
                                    {opt.fullName}{opt.isSubjectTeacher ? '' : ' (class teacher)'}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <p className="timetable-teacher-static cell-muted">
                                {teacherOptions[0]?.fullName}
                              </p>
                            )
                          )}
                        </td>
                      );
                    })
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="calendar-scroll">
          <div className="timetable-week-grid" style={{ gridTemplateColumns: `140px repeat(${DAYS.length}, 1fr)` }}>
            <div className="timetable-week-header timetable-period-header" />
            {DAYS.map((day) => (
              <div className="timetable-week-header" key={day.value}>{day.label}</div>
            ))}
            {periods.map((period) => (
              <div key={period.id} className="timetable-week-row" style={{ gridColumn: '1 / -1' }}>
                <div className="timetable-period-cell">
                  {period.name}
                  <span className="cell-muted">{period.startTime}–{period.endTime}</span>
                </div>
                {period.isBreak ? (
                  <div className="timetable-break-cell">{period.name}</div>
                ) : (
                  DAYS.map((day) => {
                    const slot = slotByCell.get(cellKey(day.value, period.id));
                    return (
                      <div className="timetable-slot-cell" key={day.value}>
                        {slot && (
                          <span
                            className="chip timetable-subject-chip"
                            style={{ '--chip-color': slot.Subject?.color || FALLBACK_COLOR }}
                          >
                            <span className="timetable-entry-subject">{slot.Subject?.name}</span>
                            <span className="timetable-entry-staff">{slot.Staff?.fullName}</span>
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
