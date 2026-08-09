import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createClass, deleteClass, fetchClasses, fetchLevels, updateClass } from './api';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PencilIcon, TrashIcon, ClassesIcon, ChevronIcon } from '../../app/AppLayout';

const emptyForm = { name: '', levelId: '' };
const emptyEditForm = {
  name: '', levelId: '', nextClassId: '', isGraduatingClass: false, feeBillingCycle: 'TERMLY',
};
const emptyFilters = { search: '', levelId: 'all' };
const BILLING_CYCLE_LABELS = { TERMLY: 'Termly', MONTHLY: 'Monthly' };

export function ClassesPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(emptyEditForm);
  const [filters, setFilters] = useState(emptyFilters);
  const queryClient = useQueryClient();

  const { data: classes = [], isLoading } = useQuery({
    queryKey: ['classes'],
    queryFn: () => fetchClasses(),
  });

  const { data: levels = [] } = useQuery({
    queryKey: ['levels'],
    queryFn: fetchLevels,
  });

  const filteredClasses = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return classes.filter((klass) => {
      if (query && !klass.name.toLowerCase().includes(query)) return false;
      if (filters.levelId !== 'all' && klass.levelId !== filters.levelId) return false;
      return true;
    });
  }, [classes, filters]);

  const hasActiveFilters = filters.search || filters.levelId !== 'all';

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['classes'] });

  const createMutation = useMutation({
    mutationFn: createClass,
    onSuccess: () => {
      invalidate();
      setForm(emptyForm);
      toast.success('Class added.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to add class.'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ classId, payload }) => updateClass(classId, payload),
    onSuccess: () => {
      invalidate();
      setEditingId(null);
      toast.success('Class updated.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to update class.'));
    },
  });

  const handleSaveEdit = (klassId) => {
    updateMutation.mutate({
      classId: klassId,
      payload: {
        name: editForm.name,
        levelId: editForm.levelId,
        nextClassId: editForm.isGraduatingClass ? null : (editForm.nextClassId || null),
        isGraduatingClass: editForm.isGraduatingClass,
        feeBillingCycle: editForm.feeBillingCycle,
      },
    });
  };

  const deleteMutation = useMutation({
    mutationFn: deleteClass,
    onSuccess: () => {
      invalidate();
      toast.success('Class deleted.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to delete class.'));
    },
  });

  const startEditing = (klass) => {
    setEditingId(klass.id);
    setEditForm({
      name: klass.name,
      levelId: klass.levelId,
      nextClassId: klass.nextClassId || '',
      isGraduatingClass: klass.isGraduatingClass,
      feeBillingCycle: klass.feeBillingCycle || 'TERMLY',
    });
  };

  const handleDelete = async (klass) => {
    const ok = await confirm({
      title: 'Delete this class?',
      message: `Delete class "${klass.name}"? This cannot be undone.`,
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(klass.id);
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><ClassesIcon /></span>
        <div className="page-header-text">
          <h2>Classes</h2>
          <p className="page-subhead">
            Every class in the school, grouped by level — add a new class, and set which class it promotes into
            at the end of the year so year-end promotion runs automatically.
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
          <label htmlFor="class-name">Class name</label>
          <input
            id="class-name"
            placeholder="e.g. 4A"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="class-level">Level</label>
          <select
            id="class-level"
            value={form.levelId}
            onChange={(e) => setForm({ ...form, levelId: e.target.value })}
            required
          >
            <option value="" disabled>
              Select level
            </option>
            {levels.map((level) => (
              <option key={level.id} value={level.id}>
                {level.name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" disabled={createMutation.isPending || !form.levelId}>
          Add class
        </button>
      </form>

      <div className="table-toolbar">
        <input
          className="table-search"
          placeholder="Search by name"
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
        />
        <select
          className="class-level-select"
          value={filters.levelId}
          onChange={(e) => setFilters({ ...filters, levelId: e.target.value })}
        >
          <option value="all">All levels</option>
          {levels.map((level) => (
            <option key={level.id} value={level.id}>{level.name}</option>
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
        <table>
          <thead>
            <tr><th>#</th><th>Name</th><th>Level</th><th>Promotes to</th><th>Fee billing</th><th></th></tr>
          </thead>
          <tbody>
            {filteredClasses.map((klass, index) => (
              <tr key={klass.id}>
                <td className="cell-muted">{index + 1}</td>
                {editingId === klass.id ? (
                  <>
                    <td>
                      <input
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        disabled={updateMutation.isPending}
                      />
                    </td>
                    <td>
                      <select
                        value={editForm.levelId}
                        onChange={(e) => setEditForm({ ...editForm, levelId: e.target.value })}
                        disabled={updateMutation.isPending}
                      >
                        {levels.map((level) => (
                          <option key={level.id} value={level.id}>
                            {level.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        value={editForm.isGraduatingClass ? 'GRADUATES' : editForm.nextClassId}
                        onChange={(e) => {
                          if (e.target.value === 'GRADUATES') {
                            setEditForm({ ...editForm, isGraduatingClass: true, nextClassId: '' });
                          } else {
                            setEditForm({ ...editForm, isGraduatingClass: false, nextClassId: e.target.value });
                          }
                        }}
                        disabled={updateMutation.isPending}
                      >
                        <option value="">Not configured</option>
                        <option value="GRADUATES">Graduates (final class)</option>
                        {classes.filter((c) => c.id !== klass.id).map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        value={editForm.feeBillingCycle}
                        onChange={(e) => setEditForm({ ...editForm, feeBillingCycle: e.target.value })}
                        disabled={updateMutation.isPending}
                      >
                        {Object.entries(BILLING_CYCLE_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          disabled={updateMutation.isPending}
                          onClick={() => handleSaveEdit(klass.id)}
                        >
                          Save
                        </button>
                        <button type="button" onClick={() => setEditingId(null)}>Cancel</button>
                      </div>
                    </td>
                  </>
                ) : (
                  <>
                    <td>{klass.name}</td>
                    <td>{klass.Level?.name || '—'}</td>
                    <td className="cell-muted">
                      {klass.isGraduatingClass ? 'Graduates' : klass.nextClass?.name || 'Not configured'}
                    </td>
                    <td className="cell-muted">{BILLING_CYCLE_LABELS[klass.feeBillingCycle] || 'Termly'}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="row-icon-btn row-icon-btn-edit"
                          onClick={() => startEditing(klass)}
                          aria-label={`Edit ${klass.name}`}
                          title="Edit"
                        >
                          <PencilIcon />
                        </button>
                        <button
                          type="button"
                          className="row-icon-btn row-icon-btn-delete"
                          onClick={() => handleDelete(klass)}
                          aria-label={`Delete ${klass.name}`}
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
            {filteredClasses.length === 0 && (
              <tr>
                <td colSpan={6} className="cell-muted">No classes match these filters.</td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
      )}
    </div>
  );
}
