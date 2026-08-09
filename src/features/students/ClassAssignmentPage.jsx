import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { assignStudentToClass, fetchClassAssignments, fetchStudents, removeClassAssignment } from './api';
import { fetchClasses } from '../academic/api';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { SearchableSelect } from '../../components/SearchableSelect';
import { TrashIcon, ClassesIcon, ChevronIcon } from '../../app/AppLayout';

const emptyForm = { studentId: '', classId: '' };
const emptyFilters = { search: '', classId: 'all' };

export function ClassAssignmentPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [filters, setFilters] = useState(emptyFilters);

  const { data: assignments = [], isLoading } = useQuery({
    queryKey: ['student-class-assignments'],
    queryFn: () => fetchClassAssignments(),
  });

  const { data: students = [] } = useQuery({
    queryKey: ['students', 'ACTIVE'],
    queryFn: () => fetchStudents('ACTIVE'),
  });

  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: () => fetchClasses(),
  });

  // fetchStudents already returns rows ordered alphabetically by last name
  // (listStudents) — no re-sort needed.
  const studentOptions = useMemo(
    () => students.map((s) => ({ value: s.id, label: `${s.fullName} (${s.studentNumber})` })),
    [students],
  );
  const classOptions = useMemo(() => classes.map((c) => ({ value: c.id, label: c.name })), [classes]);

  // fetchClassAssignments already returns rows ordered alphabetically by
  // last name (listClassAssignments) — filtering preserves that order.
  const filteredAssignments = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return assignments.filter((a) => {
      if (query && !(a.Student?.fullName || '').toLowerCase().includes(query)) return false;
      if (filters.classId !== 'all' && a.classId !== filters.classId) return false;
      return true;
    });
  }, [assignments, filters]);

  const hasActiveFilters = filters.search || filters.classId !== 'all';

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['student-class-assignments'] });

  const assignMutation = useMutation({
    mutationFn: assignStudentToClass,
    onSuccess: () => {
      invalidate();
      setForm(emptyForm);
      toast.success('Student assigned to class.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to assign student to class.'));
    },
  });

  const removeMutation = useMutation({
    mutationFn: removeClassAssignment,
    onSuccess: () => {
      invalidate();
      toast.success('Assignment removed.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to remove assignment.'));
    },
  });

  const handleRemove = async (assignment) => {
    const ok = await confirm({
      title: 'Remove this class assignment?',
      message: `Remove ${assignment.Student?.fullName || 'this student'} from ${assignment.Class?.name}?`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    removeMutation.mutate(assignment.id);
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><ClassesIcon /></span>
        <div className="page-header-text">
          <h2>Class Assignment</h2>
          <p className="page-subhead">
            Assign each active student to a class, and reassign them if they move classes mid-year — this is
            what determines which class a student&apos;s attendance, scores, and fees are tied to.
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

      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          assignMutation.mutate(form);
        }}
      >
        <div className="form-field">
          <label id="assignment-student-label">Student</label>
          <SearchableSelect
            options={studentOptions}
            value={form.studentId}
            onChange={(studentId) => setForm({ ...form, studentId })}
            placeholder="Select student"
            disabled={assignMutation.isPending}
            ariaLabelledBy="assignment-student-label"
          />
        </div>
        <div className="form-field">
          <label id="assignment-class-label">Class</label>
          <SearchableSelect
            options={classOptions}
            value={form.classId}
            onChange={(classId) => setForm({ ...form, classId })}
            placeholder="Select class"
            disabled={assignMutation.isPending}
            ariaLabelledBy="assignment-class-label"
          />
        </div>
        <button type="submit" disabled={assignMutation.isPending || !form.studentId || !form.classId}>
          Assign
        </button>
      </form>

      <div className="table-toolbar">
        <input
          className="table-search"
          placeholder="Search by student name"
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
        />
        <select className="class-level-select" value={filters.classId} onChange={(e) => setFilters({ ...filters, classId: e.target.value })}>
          <option value="all">All classes</option>
          {classes.map((klass) => (
            <option key={klass.id} value={klass.id}>{klass.name}</option>
          ))}
        </select>
        {hasActiveFilters && (
          <button type="button" onClick={() => setFilters(emptyFilters)}>Clear filters</button>
        )}
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <div className="table-scroll">
          <table className="table-header-green">
            <thead>
              <tr><th>#</th><th>Student</th><th>Student #</th><th>Class</th><th></th></tr>
            </thead>
            <tbody>
              {filteredAssignments.map((a, index) => (
                <tr key={a.id}>
                  <td className="cell-muted">{index + 1}</td>
                  <td>{a.Student?.fullName || '—'}</td>
                  <td className="cell-muted">{a.Student?.studentNumber || '—'}</td>
                  <td>{a.Class?.name || '—'}</td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="row-icon-btn row-icon-btn-delete"
                        onClick={() => handleRemove(a)}
                        aria-label={`Remove ${a.Student?.fullName || 'this student'} from ${a.Class?.name || 'class'}`}
                        title="Remove"
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredAssignments.length === 0 && (
                <tr>
                  <td colSpan={5} className="cell-muted">No assignments match these filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
