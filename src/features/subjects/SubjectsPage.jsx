import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSubject, deleteSubject, fetchSubjects, updateSubject } from './api';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PencilIcon, TrashIcon, SubjectsIcon, ChevronIcon } from '../../app/AppLayout';

// Same first swatch as the app's validated categorical chart palette (see
// DashboardPage.jsx's CATEGORICAL) — a sensible default for a brand-new
// subject rather than an arbitrary color.
const DEFAULT_COLOR = '#2a78d6';
const emptyForm = { name: '', code: '', color: DEFAULT_COLOR };

export function SubjectsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const queryClient = useQueryClient();

  const { data: subjects = [], isLoading } = useQuery({
    queryKey: ['subjects'],
    queryFn: fetchSubjects,
  });

  const filteredSubjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return subjects;
    return subjects.filter(
      (subject) => subject.name.toLowerCase().includes(query) || subject.code.toLowerCase().includes(query),
    );
  }, [subjects, search]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['subjects'] });

  const createMutation = useMutation({
    mutationFn: createSubject,
    onSuccess: () => {
      invalidate();
      setForm(emptyForm);
      toast.success('Subject added.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to add subject.'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ subjectId, payload }) => updateSubject(subjectId, payload),
    onSuccess: () => {
      invalidate();
      setEditingId(null);
      toast.success('Subject updated.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to update subject.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteSubject,
    onSuccess: () => {
      invalidate();
      toast.success('Subject deleted.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to delete subject.'));
    },
  });

  const startEditing = (subject) => {
    setEditingId(subject.id);
    setEditForm({ name: subject.name, code: subject.code, color: subject.color || DEFAULT_COLOR });
  };

  const handleDelete = async (subject) => {
    const ok = await confirm({
      title: 'Delete this subject?',
      message: `Delete subject "${subject.name}"?`,
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(subject.id);
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><SubjectsIcon /></span>
        <div className="page-header-text">
          <h2>Subjects</h2>
          <p className="page-subhead">
            Every subject taught at the school, each with a code and a color used throughout timetables,
            assessments, and reports.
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
          createMutation.mutate(form);
        }}
      >
        <div className="form-field">
          <label htmlFor="subject-name">Subject name</label>
          <input
            id="subject-name"
            placeholder="e.g. Mathematics"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="subject-code">Code</label>
          <input
            id="subject-code"
            placeholder="e.g. MATH"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="subject-color">Color</label>
          <input
            id="subject-color"
            type="color"
            className="subject-color-input"
            value={form.color}
            onChange={(e) => setForm({ ...form, color: e.target.value })}
          />
        </div>
        <button type="submit" disabled={createMutation.isPending}>Add subject</button>
      </form>

      <div className="table-toolbar">
        <input
          className="table-search"
          placeholder="Search by name or code"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button type="button" onClick={() => setSearch('')}>Clear filters</button>
        )}
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <div className="table-scroll">
        <table>
          <thead>
            <tr><th>#</th><th>Name</th><th>Code</th><th>Color</th><th></th></tr>
          </thead>
          <tbody>
            {filteredSubjects.map((subject, index) => (
              <tr key={subject.id}>
                <td className="cell-muted">{index + 1}</td>
                {editingId === subject.id ? (
                  <>
                    <td>
                      <input
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        disabled={updateMutation.isPending}
                      />
                    </td>
                    <td>
                      <input
                        value={editForm.code}
                        onChange={(e) => setEditForm({ ...editForm, code: e.target.value })}
                        disabled={updateMutation.isPending}
                      />
                    </td>
                    <td>
                      <input
                        type="color"
                        className="subject-color-input"
                        value={editForm.color}
                        onChange={(e) => setEditForm({ ...editForm, color: e.target.value })}
                        disabled={updateMutation.isPending}
                      />
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          disabled={updateMutation.isPending}
                          onClick={() => updateMutation.mutate({ subjectId: subject.id, payload: editForm })}
                        >
                          Save
                        </button>
                        <button type="button" onClick={() => setEditingId(null)}>Cancel</button>
                      </div>
                    </td>
                  </>
                ) : (
                  <>
                    <td>{subject.name}</td>
                    <td>{subject.code}</td>
                    <td>
                      <span className="subject-color-swatch" style={{ '--swatch-color': subject.color || DEFAULT_COLOR }} />
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="row-icon-btn row-icon-btn-edit"
                          onClick={() => startEditing(subject)}
                          aria-label={`Edit ${subject.name}`}
                          title="Edit"
                        >
                          <PencilIcon />
                        </button>
                        <button
                          type="button"
                          className="row-icon-btn row-icon-btn-delete"
                          onClick={() => handleDelete(subject)}
                          aria-label={`Delete ${subject.name}`}
                          title="Delete"
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </td>
                  </>
                )}
              </tr>
            ))}
            {filteredSubjects.length === 0 && (
              <tr>
                <td colSpan={5} className="cell-muted">No subjects match this search.</td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
      )}
    </div>
  );
}
