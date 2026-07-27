import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchClassTimetable, saveClassTimetable } from './api';
import { fetchClasses, fetchAcademicYears, fetchTerms } from '../academic/api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const EMPTY_ARRAY = [];
const DAYS = [
  { value: 'MONDAY', label: 'Monday' },
  { value: 'TUESDAY', label: 'Tuesday' },
  { value: 'WEDNESDAY', label: 'Wednesday' },
  { value: 'THURSDAY', label: 'Thursday' },
  { value: 'FRIDAY', label: 'Friday' },
];

// A small fixed rotation over the app's existing Notion-style chip palette
// (see index.css's .chip-blue/amber/green/violet) — cycled by each
// subject's position in the class's teacher-assignment list, so the same
// subject always lands on the same color for a given class between reloads,
// without needing a color field on Subject itself.
const CHIP_COLORS = ['chip-blue', 'chip-amber', 'chip-green', 'chip-violet'];

function cellKey(dayOfWeek, periodId) {
  return `${dayOfWeek}:${periodId}`;
}

export function TimetablePage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [classId, setClassId] = useState('');
  const [drafts, setDrafts] = useState({});
  const [view, setView] = useState('grid');
  const [academicYearId, setAcademicYearId] = useState('');

  const { data: classes = EMPTY_ARRAY } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });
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
  // AttendanceRegisterPage's `drafts` state.
  useEffect(() => {
    const next = {};
    slots.forEach((slot) => {
      next[cellKey(slot.dayOfWeek, slot.periodId)] = slot.subjectId;
    });
    setDrafts(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timetable]);

  const noTeachersAssigned = !!classId && !isLoading && subjectTeachers.length === 0;

  const saveMutation = useMutation({
    mutationFn: saveClassTimetable,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Timetable saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save timetable.')),
  });

  const setCell = (dayOfWeek, periodId, subjectId) => {
    setDrafts((prev) => ({ ...prev, [cellKey(dayOfWeek, periodId)]: subjectId }));
  };

  const teacherBySubjectId = useMemo(() => {
    const map = new Map();
    subjectTeachers.forEach((st) => map.set(st.subjectId, st.Staff?.fullName));
    return map;
  }, [subjectTeachers]);

  const chipColorBySubjectId = useMemo(() => {
    const map = new Map();
    subjectTeachers.forEach((st, index) => map.set(st.subjectId, CHIP_COLORS[index % CHIP_COLORS.length]));
    return map;
  }, [subjectTeachers]);

  const slotByCell = useMemo(() => {
    const map = new Map();
    slots.forEach((slot) => map.set(cellKey(slot.dayOfWeek, slot.periodId), slot));
    return map;
  }, [slots]);

  const handleSave = () => {
    const entries = periods
      .filter((p) => !p.isBreak)
      .flatMap((period) => DAYS.map((day) => ({
        dayOfWeek: day.value,
        periodId: period.id,
        subjectId: drafts[cellKey(day.value, period.id)] || null,
      })))
      .filter((entry) => entry.subjectId);

    saveMutation.mutate({ classId, entries });
  };

  const showContent = !!classId && !isLoading && !noTeachersAssigned && periods.length > 0;

  return (
    <div>
      <div className="page-header-row">
        <h2>Timetable</h2>
        <div className="row-actions">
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
      <p className="dashboard-subhead">
        Build a class's weekly schedule from the subjects and teachers already set up in Teacher Assignments. Saving
        replaces the whole week for this class at once, and a teacher already booked into another class at the same
        day and period is blocked.
      </p>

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
      </div>

      {!classId ? (
        <p className="cell-muted">Select a class to view or edit its timetable.</p>
      ) : isLoading ? (
        <p>Loading…</p>
      ) : noTeachersAssigned ? (
        <p className="cell-muted">
          This class has no subject teachers assigned yet. Set them up in Teacher Assignments before building a
          timetable.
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
                      const value = drafts[key] || '';
                      return (
                        <td key={key}>
                          <select
                            value={value}
                            onChange={(e) => setCell(day.value, period.id, e.target.value)}
                            disabled={saveMutation.isPending}
                          >
                            <option value="">— Free —</option>
                            {subjectTeachers.map((st) => (
                              <option key={st.subjectId} value={st.subjectId}>
                                {st.Subject?.name} ({teacherBySubjectId.get(st.subjectId)})
                              </option>
                            ))}
                          </select>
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
                          <span className={`chip ${chipColorBySubjectId.get(slot.subjectId) || 'chip-blue'}`}>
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
