import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchMyClasses, fetchRegister, saveRegister } from './api';
import { fetchAcademicYears, fetchTerms, fetchClasses } from '../academic/api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { AttendanceIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];
const EMPTY_OBJECT = {};
const STATUSES = [
  { value: 'PRESENT', label: 'Present' },
  { value: 'ABSENT', label: 'Absent' },
];

function today() {
  return new Date().toISOString().slice(0, 10);
}

// Both `dateOfBirth` and `date` are plain YYYY-MM-DD strings, so comparing
// the trailing MM-DD slice avoids any timezone-conversion pitfalls entirely.
function isBirthday(dateOfBirth, date) {
  return !!dateOfBirth && dateOfBirth.slice(5) === date.slice(5);
}

export function AttendanceRegisterPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [academicYearId, setAcademicYearId] = useState('');
  const [termId, setTermId] = useState('');
  const [classId, setClassId] = useState('');
  const [date, setDate] = useState(today());
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState({});

  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', academicYearId],
    queryFn: () => fetchTerms(academicYearId),
    enabled: !!academicYearId,
  });
  const { data: myClasses, isLoading: myClassesLoading } = useQuery({
    queryKey: ['attendance-my-classes'], queryFn: fetchMyClasses,
  });
  const { data: allClasses = EMPTY_ARRAY } = useQuery({
    queryKey: ['classes'],
    queryFn: () => fetchClasses(),
    enabled: !!myClasses?.unrestricted,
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

  const unrestricted = !!myClasses?.unrestricted;
  const classOptions = unrestricted
    ? allClasses.map((c) => ({ id: c.id, name: c.name }))
    : (myClasses?.classes || EMPTY_ARRAY);

  const noClasses = !myClassesLoading && !unrestricted && classOptions.length === 0;

  // A restricted TEACHER may only mark the register for a class they're the
  // registered class teacher of — enforced authoritatively on the backend
  // (assertClassScopeAccess, ClassTeacher-based), but the dropdown itself
  // already only offers in-scope classes. This is the backstop that keeps a
  // stale selection honest if the assignment list changes underneath it
  // (e.g. their ClassTeacher assignment is revoked mid-session), same
  // pattern as ExamScorePage/AssessmentGridPage.
  useEffect(() => {
    if (myClassesLoading || unrestricted) return;
    if (classId && !classOptions.some((c) => c.id === classId)) {
      setClassId('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classOptions, unrestricted, myClassesLoading]);

  // Locked to the current academic year/term — no picker; attendance is
  // always taken for today/the current term, not a historical record.
  const currentAcademicYear = academicYears.find((y) => y.id === academicYearId);
  const currentTerm = terms.find((t) => t.id === termId);

  const registerEnabled = !!classId && !!termId && !!date;
  const registerQueryKey = ['attendance-register', classId, termId, date];
  const { data: register, isLoading: registerLoading, error: registerError } = useQuery({
    queryKey: registerQueryKey,
    queryFn: () => fetchRegister({ classId, termId, date }),
    enabled: registerEnabled,
    retry: false,
  });

  useEffect(() => {
    if (registerError) toast.error(getErrorMessage(registerError, 'You cannot access this class.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registerError]);

  const students = register?.students || EMPTY_ARRAY;
  // Stable empty-object fallback — feeds a useEffect dependency array below,
  // and a fresh `{}` literal every render (while `register` is undefined,
  // e.g. before a class/date is picked) would never let that effect settle
  // (same class of bug fixed in ExamScorePage.jsx/AssessmentGridPage.jsx).
  const statuses = register?.statuses || EMPTY_OBJECT;

  // Explicit last-name sort using the real stored field (resolveRoster
  // exposes lastName/firstName alongside fullName) rather than relying on
  // the backend's query order alone.
  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = query ? students.filter((s) => s.fullName.toLowerCase().includes(query)) : students;
    return [...filtered].sort((a, b) => (
      a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName)
    ));
  }, [students, search]);

  useEffect(() => {
    const next = {};
    students.forEach((student) => {
      if (statuses[student.id]) next[student.id] = statuses[student.id];
    });
    setDrafts(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [students, statuses]);

  const saveMutation = useMutation({
    mutationFn: saveRegister,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: registerQueryKey });
      const n = result?.notifications;
      if (n && n.attempted > 0) {
        toast.success(
          `Register saved. ${n.sent} parent SMS sent${n.failed > 0 ? `, ${n.failed} failed` : ''}`
          + `${n.skippedNoContact > 0 ? `, ${n.skippedNoContact} student${n.skippedNoContact === 1 ? '' : 's'} with no parent contact on file` : ''}.`,
        );
      } else {
        toast.success('Register saved.');
      }
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to save the register.'));
    },
  });

  const statusCounts = useMemo(() => {
    const counts = { PRESENT: 0, ABSENT: 0 };
    Object.values(drafts).forEach((status) => {
      if (counts[status] !== undefined) counts[status] += 1;
    });
    return counts;
  }, [drafts]);
  const unmarkedCount = students.length - (statusCounts.PRESENT + statusCounts.ABSENT);

  // A student already saved for this date is locked — re-marking them would
  // silently overwrite what was recorded (and re-notify their parent by
  // SMS). Only students with no saved status yet stay editable, so a
  // teacher can go back and mark stragglers without disturbing the rest.
  const isLocked = (studentId) => !!statuses[studentId];

  const setStatus = (studentId, status) => {
    if (isLocked(studentId)) return;
    setDrafts((prev) => ({ ...prev, [studentId]: status }));
  };

  const markAllPresent = () => {
    setDrafts((prev) => {
      const next = { ...prev };
      students.forEach((student) => {
        if (!isLocked(student.id)) next[student.id] = 'PRESENT';
      });
      return next;
    });
  };

  const clearAll = () => {
    setDrafts((prev) => {
      const next = {};
      students.forEach((student) => {
        if (isLocked(student.id)) next[student.id] = prev[student.id];
      });
      return next;
    });
  };

  const handleSave = () => {
    // Locked (already-saved) students are excluded — nothing changed for
    // them, and resending would re-trigger a duplicate parent SMS.
    const records = Object.entries(drafts)
      .filter(([studentId, status]) => !!status && !isLocked(studentId))
      .map(([studentId, status]) => ({ studentId, status }));
    if (records.length === 0) {
      toast.error('Mark at least one student before saving.');
      return;
    }
    saveMutation.mutate({
      classId, termId, date, records,
    });
  };

  return (
    <div>
      <div className="dashboard-hero">
        <div className="dashboard-hero-icon" aria-hidden="true">
          <AttendanceIcon />
        </div>
        <div className="dashboard-hero-body">
          <h2>Attendance Register</h2>
          <p className="dashboard-subhead">
            Mark each student present or absent for the selected day. Saved daily marks feed the attendance line
            on report cards. A student is locked once saved for the day — only students not yet marked stay editable.
            Saving sends each parent a same-day SMS with their child&apos;s status, present or absent.
          </p>
        </div>
      </div>

      {noClasses ? (
        <p className="cell-muted">
          You are not registered as the class teacher for any class yet. Contact your school administrator to get
          assigned before you can mark a register.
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
                <label htmlFor="attendance-class">Class</label>
                <select id="attendance-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
                  <option value="" disabled>Select class</option>
                  {classOptions.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="attendance-date">Date</label>
                <input id="attendance-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="attendance-search">Search</label>
                <input
                  id="attendance-search"
                  className="filter-search"
                  placeholder="Search by student name"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
          </PageCard.Header>

          <PageCard.Body>
            {!registerEnabled ? (
              <p className="cell-muted">Select a term, class, and date to mark the register.</p>
            ) : registerError ? (
              <p className="cell-muted">{getErrorMessage(registerError, 'You cannot access this class.')}</p>
            ) : registerLoading ? (
              <p>Loading…</p>
            ) : (
              <div>
                <div className="page-header-row">
                  <p className="cell-muted">{students.length} student{students.length === 1 ? '' : 's'} on roll</p>
                  <div className="row-actions">
                    <button type="button" onClick={markAllPresent}>Mark all present</button>
                    <button type="button" onClick={clearAll}>Clear all</button>
                    <button type="button" onClick={handleSave} disabled={saveMutation.isPending}>
                      {saveMutation.isPending ? 'Saving…' : 'Save register'}
                    </button>
                  </div>
                </div>
                <div className="report-summary-grid">
                  <div className="report-stat">
                    <span className="report-stat-label">Present</span>
                    <span className="report-stat-value">{statusCounts.PRESENT}</span>
                  </div>
                  <div className="report-stat">
                    <span className="report-stat-label">Absent</span>
                    <span className="report-stat-value">{statusCounts.ABSENT}</span>
                  </div>
                  <div className="report-stat">
                    <span className="report-stat-label">Not yet marked</span>
                    <span className="report-stat-value">{unmarkedCount}</span>
                  </div>
                </div>
                <div className="table-scroll">
                  <table className="fee-grid">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Student</th>
                        <th>Student #</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStudents.map((student, index) => (
                        <tr
                          key={student.id}
                          className={drafts[student.id] ? `attendance-row-${drafts[student.id].toLowerCase()}` : ''}
                        >
                          <td className="cell-muted">{index + 1}</td>
                          <td>
                            {student.fullName}
                            {isBirthday(student.dateOfBirth, date) && (
                              <span className="badge birthday-badge" title="Birthday today">🎂 Birthday</span>
                            )}
                          </td>
                          <td className="cell-muted">{student.studentNumber}</td>
                          <td>
                            {isLocked(student.id) ? (
                              <div className="attendance-status-locked">
                                <span className={`attendance-status-badge status-${statuses[student.id].toLowerCase()}`}>
                                  {STATUSES.find((s) => s.value === statuses[student.id])?.label}
                                </span>
                                <span className="cell-muted">Saved</span>
                              </div>
                            ) : (
                              <div className="attendance-status-group" role="radiogroup" aria-label={`Attendance status for ${student.fullName}`}>
                                {STATUSES.map((s) => (
                                  <label
                                    key={s.value}
                                    className={`attendance-status-option status-${s.value.toLowerCase()}${drafts[student.id] === s.value ? ' checked' : ''}`}
                                  >
                                    <input
                                      type="radio"
                                      name={`attendance-status-${student.id}`}
                                      checked={drafts[student.id] === s.value}
                                      onChange={() => setStatus(student.id, s.value)}
                                    />
                                    {s.label}
                                  </label>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                      {filteredStudents.length === 0 && (
                        <tr>
                          <td colSpan={4} className="cell-muted">No students match this search.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <div className="page-header-row">
                  <p className="cell-muted">{students.length} student{students.length === 1 ? '' : 's'} on roll</p>
                  <div className="row-actions">
                    <button type="button" onClick={markAllPresent}>Mark all present</button>
                    <button type="button" onClick={clearAll}>Clear all</button>
                    <button type="button" onClick={handleSave} disabled={saveMutation.isPending}>
                      {saveMutation.isPending ? 'Saving…' : 'Save register'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </PageCard.Body>
        </PageCard>
      )}
    </div>
  );
}
