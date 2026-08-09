import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createStaffDuty, deleteStaffDuty, fetchStaffDuties, updateStaffDuty } from './api';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PencilIcon, TrashIcon, DutyIcon, ChevronIcon } from '../../app/AppLayout';

const emptyForm = { name: '', description: '' };

export function StaffDutyPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const queryClient = useQueryClient();

  const { data: duties = [], isLoading } = useQuery({
    queryKey: ['staff-duties'],
    queryFn: fetchStaffDuties,
  });

  const filteredDuties = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return duties;
    return duties.filter((duty) => duty.name.toLowerCase().includes(query));
  }, [duties, search]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['staff-duties'] });

  const createMutation = useMutation({
    mutationFn: createStaffDuty,
    onSuccess: () => {
      invalidate();
      setForm(emptyForm);
      toast.success('Duty added.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to add duty.'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ dutyId, payload }) => updateStaffDuty(dutyId, payload),
    onSuccess: () => {
      invalidate();
      setEditingId(null);
      toast.success('Duty updated.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to update duty.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteStaffDuty,
    onSuccess: () => {
      invalidate();
      toast.success('Duty deleted.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to delete duty.'));
    },
  });

  const startEditing = (duty) => {
    setEditingId(duty.id);
    setEditForm({ name: duty.name, description: duty.description || '' });
  };

  const handleDelete = async (duty) => {
    const ok = await confirm({
      title: 'Delete this duty?',
      message: `Delete duty "${duty.name}"?`,
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(duty.id);
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><DutyIcon /></span>
        <div className="page-header-text">
          <h2>Staff Duty</h2>
          <p className="page-subhead">
            The list of duties staff can be assigned to — gate duty, supervision, and the like. Add a duty here
            before assigning it on the Duty Roster.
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
          <label htmlFor="duty-name">Duty name</label>
          <input
            id="duty-name"
            placeholder="e.g. Gate Duty"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="duty-description">Description (optional)</label>
          <input
            id="duty-description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>
        <button type="submit" disabled={createMutation.isPending}>Add duty</button>
      </form>

      <div className="table-toolbar">
        <input
          className="table-search"
          placeholder="Search by name"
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
              <tr><th>#</th><th>Name</th><th>Description</th><th></th></tr>
            </thead>
            <tbody>
              {filteredDuties.map((duty, index) => (
                <tr key={duty.id}>
                  <td className="cell-muted">{index + 1}</td>
                  {editingId === duty.id ? (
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
                          value={editForm.description}
                          onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                          disabled={updateMutation.isPending}
                        />
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            disabled={updateMutation.isPending}
                            onClick={() => updateMutation.mutate({ dutyId: duty.id, payload: editForm })}
                          >
                            Save
                          </button>
                          <button type="button" onClick={() => setEditingId(null)}>Cancel</button>
                        </div>
                      </td>
                    </>
                  ) : (
                    <>
                      <td>{duty.name}</td>
                      <td className="cell-muted">{duty.description || '—'}</td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-edit"
                            onClick={() => startEditing(duty)}
                            aria-label={`Edit ${duty.name}`}
                            title="Edit"
                          >
                            <PencilIcon />
                          </button>
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-delete"
                            onClick={() => handleDelete(duty)}
                            aria-label={`Delete ${duty.name}`}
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
              {filteredDuties.length === 0 && (
                <tr>
                  <td colSpan={4} className="cell-muted">No duties match this search.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
