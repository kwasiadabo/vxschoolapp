import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchClasses } from '../academic/api';
import { fetchSubjects } from '../subjects/api';
import { fetchStaff } from '../staff/api';
import {
  addClassTeacher,
  assignSubjectTeacher,
  fetchClassTeachers,
  fetchSubjectTeachers,
  removeClassTeacher,
  removeSubjectTeacher,
} from './api';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { SearchableSelect } from '../../components/SearchableSelect';
import { getErrorMessage } from '../../lib/errorMessage';
import { TrashIcon, AssignmentIcon, ChevronIcon } from '../../app/AppLayout';

const emptyClassTeacherForm = { classId: '', staffId: '' };
const emptySubjectTeacherForm = { classId: '', subjectId: '', staffId: '' };

export function TeacherAssignmentsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [classTeacherForm, setClassTeacherForm] = useState(
    emptyClassTeacherForm,
  );
  const [subjectTeacherForm, setSubjectTeacherForm] = useState(
    emptySubjectTeacherForm,
  );

  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: () => fetchClasses(),
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: fetchSubjects,
  });

  const { data: staff = [] } = useQuery({
    queryKey: ['staff', 'ACTIVE'],
    queryFn: () => fetchStaff('ACTIVE'),
  });

  const { data: classTeachers = [], isLoading: classTeachersLoading } =
    useQuery({
      queryKey: ['class-teachers'],
      queryFn: fetchClassTeachers,
    });

  const { data: subjectTeachers = [], isLoading: subjectTeachersLoading } =
    useQuery({
      queryKey: ['subject-teachers'],
      queryFn: fetchSubjectTeachers,
    });

  const teachingStaffOptions = useMemo(
    () =>
      staff
        .filter((member) => member.staffType === 'TEACHING')
        .map((member) => ({ value: member.id, label: member.fullName })),
    [staff],
  );
  const classOptions = useMemo(
    () => classes.map((klass) => ({ value: klass.id, label: klass.name })),
    [classes],
  );
  const subjectOptions = useMemo(
    () =>
      subjects.map((subject) => ({ value: subject.id, label: subject.name })),
    [subjects],
  );

  const addClassTeacherMutation = useMutation({
    mutationFn: addClassTeacher,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['class-teachers'] });
      setClassTeacherForm(emptyClassTeacherForm);
      toast.success('Class teacher assigned.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to assign class teacher.'));
    },
  });

  const removeClassTeacherMutation = useMutation({
    mutationFn: removeClassTeacher,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['class-teachers'] });
      toast.success('Class teacher removed.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to remove class teacher.'));
    },
  });

  const assignSubjectTeacherMutation = useMutation({
    mutationFn: assignSubjectTeacher,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subject-teachers'] });
      setSubjectTeacherForm(emptySubjectTeacherForm);
      toast.success('Subject teacher assigned.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to assign subject teacher.'));
    },
  });

  const removeSubjectTeacherMutation = useMutation({
    mutationFn: removeSubjectTeacher,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subject-teachers'] });
      toast.success('Assignment removed.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to remove assignment.'));
    },
  });

  const handleAddClassTeacher = (e) => {
    e.preventDefault();
    addClassTeacherMutation.mutate(classTeacherForm);
  };

  const handleRemoveClassTeacher = async (assignment) => {
    const ok = await confirm({
      title: 'Remove class teacher?',
      message: `Remove ${assignment.Staff?.fullName || 'this teacher'} as class teacher of ${assignment.Class?.name}?`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    removeClassTeacherMutation.mutate(assignment.id);
  };

  const handleAssignSubjectTeacher = (e) => {
    e.preventDefault();
    assignSubjectTeacherMutation.mutate(subjectTeacherForm);
  };

  const handleRemoveSubjectTeacher = async (assignment) => {
    const ok = await confirm({
      title: 'Remove subject teacher?',
      message: `Remove ${assignment.Staff?.fullName || 'this teacher'} from ${assignment.Subject?.name} — ${assignment.Class?.name}?`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    removeSubjectTeacherMutation.mutate(assignment.id);
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><AssignmentIcon /></span>
        <div className="page-header-text">
          <h2>Class Teacher/Subject Teacher Assignment</h2>
          <p className="page-subhead">
            Assign a class teacher to each class, and a subject teacher to each subject within a class —
            both drive who shows up across attendance, assessment, and reporting for that class or subject.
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

      <div className="import-section-card assignment-card">
      <h3>Class teachers</h3>
      <p className="cell-muted">
        Assign one or more teachers to a class as class teacher.
      </p>

      <form className="inline-form" onSubmit={handleAddClassTeacher}>
        <div className="form-field">
          <label id="class-teacher-class-label">Class</label>
          <SearchableSelect
            options={classOptions}
            value={classTeacherForm.classId}
            onChange={(classId) =>
              setClassTeacherForm({ ...classTeacherForm, classId })
            }
            placeholder="Select class"
            disabled={addClassTeacherMutation.isPending}
            ariaLabelledBy="class-teacher-class-label"
          />
        </div>
        <div className="form-field">
          <label id="class-teacher-teacher-label">Teacher</label>
          <SearchableSelect
            options={teachingStaffOptions}
            value={classTeacherForm.staffId}
            onChange={(staffId) =>
              setClassTeacherForm({ ...classTeacherForm, staffId })
            }
            placeholder="Select teacher"
            disabled={addClassTeacherMutation.isPending}
            ariaLabelledBy="class-teacher-teacher-label"
          />
        </div>
        <button
          type="submit"
          disabled={
            addClassTeacherMutation.isPending ||
            !classTeacherForm.classId ||
            !classTeacherForm.staffId
          }
        >
          Assign
        </button>
      </form>

      <details className="assignment-list-group">
        <summary>
          Class teacher assignments
          {!classTeachersLoading && ` (${classTeachers.length})`}
        </summary>
        {classTeachersLoading ? (
          <p>Loading…</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Class</th>
                  <th>Teacher</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {classTeachers.map((assignment, index) => (
                  <tr key={assignment.id}>
                    <td className="cell-muted">{index + 1}</td>
                    <td>{assignment.Class?.name || '—'}</td>
                    <td>{assignment.Staff?.fullName || '—'}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="row-icon-btn row-icon-btn-delete"
                          onClick={() => handleRemoveClassTeacher(assignment)}
                          aria-label={`Remove ${assignment.Staff?.fullName || 'teacher'}`}
                          title="Remove"
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {classTeachers.length === 0 && (
                  <tr>
                    <td colSpan={4} className="cell-muted">
                      No class teachers assigned yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </details>
      </div>

      <div className="import-section-card assignment-card">
      <h3>Subject teachers</h3>
      <p className="cell-muted">
        Assign a teacher to a subject for a particular class.
      </p>

      <form className="inline-form" onSubmit={handleAssignSubjectTeacher}>
        <div className="form-field">
          <label id="subject-teacher-class-label">Class</label>
          <SearchableSelect
            options={classOptions}
            value={subjectTeacherForm.classId}
            onChange={(classId) =>
              setSubjectTeacherForm({ ...subjectTeacherForm, classId })
            }
            placeholder="Select class"
            disabled={assignSubjectTeacherMutation.isPending}
            ariaLabelledBy="subject-teacher-class-label"
          />
        </div>
        <div className="form-field">
          <label id="subject-teacher-subject-label">Subject</label>
          <SearchableSelect
            options={subjectOptions}
            value={subjectTeacherForm.subjectId}
            onChange={(subjectId) =>
              setSubjectTeacherForm({ ...subjectTeacherForm, subjectId })
            }
            placeholder="Select subject"
            disabled={assignSubjectTeacherMutation.isPending}
            ariaLabelledBy="subject-teacher-subject-label"
          />
        </div>
        <div className="form-field">
          <label id="subject-teacher-teacher-label">Teacher</label>
          <SearchableSelect
            options={teachingStaffOptions}
            value={subjectTeacherForm.staffId}
            onChange={(staffId) =>
              setSubjectTeacherForm({ ...subjectTeacherForm, staffId })
            }
            placeholder="Select teacher"
            disabled={assignSubjectTeacherMutation.isPending}
            ariaLabelledBy="subject-teacher-teacher-label"
          />
        </div>
        <button
          type="submit"
          disabled={
            assignSubjectTeacherMutation.isPending ||
            !subjectTeacherForm.classId ||
            !subjectTeacherForm.subjectId ||
            !subjectTeacherForm.staffId
          }
        >
          Assign
        </button>
      </form>

      <details className="assignment-list-group">
        <summary>
          Subject teacher assignments
          {!subjectTeachersLoading && ` (${subjectTeachers.length})`}
        </summary>
        {subjectTeachersLoading ? (
          <p>Loading…</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Class</th>
                  <th>Subject</th>
                  <th>Teacher</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {subjectTeachers.map((assignment, index) => (
                  <tr key={assignment.id}>
                    <td className="cell-muted">{index + 1}</td>
                    <td>{assignment.Class?.name || '—'}</td>
                    <td>{assignment.Subject?.name || '—'}</td>
                    <td>{assignment.Staff?.fullName || '—'}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="row-icon-btn row-icon-btn-delete"
                          onClick={() => handleRemoveSubjectTeacher(assignment)}
                          aria-label={`Remove ${assignment.Staff?.fullName || 'teacher'}`}
                          title="Remove"
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {subjectTeachers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="cell-muted">
                      No subject teacher assignments yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </details>
    </div>
  </div>
  );
}
