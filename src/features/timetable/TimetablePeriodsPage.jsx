import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchTimetablePeriods, createTimetablePeriod, updateTimetablePeriod, deleteTimetablePeriod,
} from './api';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PencilIcon, TrashIcon, TimetableIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];
const emptyForm = {
  name: '', startTime: '08:00', endTime: '08:40', sortOrder: '0', isBreak: false,
};

// Setup for the class timetable grid (see Timetable) — the bell schedule
// every class's grid is built against. Mirrors expenses/ExpenseItemsPage.jsx's
// item CRUD table.
export function TimetablePeriodsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [newForm, setNewForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(emptyForm);

  const { data: periods = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['timetable-periods'],
    queryFn: fetchTimetablePeriods,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['timetable-periods'] });

  const createMutation = useMutation({
    mutationFn: createTimetablePeriod,
    onSuccess: () => {
      invalidate();
      setNewForm(emptyForm);
      toast.success('Period added.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to add period.')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updateTimetablePeriod(id, payload),
    onSuccess: () => {
      invalidate();
      setEditingId(null);
      toast.success('Period updated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update period.')),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteTimetablePeriod,
    onSuccess: () => {
      invalidate();
      toast.success('Period removed.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to remove period.')),
  });

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newForm.name.trim()) return;
    createMutation.mutate({
      name: newForm.name.trim(),
      startTime: newForm.startTime,
      endTime: newForm.endTime,
      sortOrder: Number(newForm.sortOrder) || 0,
      isBreak: newForm.isBreak,
    });
  };

  const handleStartEdit = (period) => {
    setEditingId(period.id);
    setEditForm({
      name: period.name,
      startTime: period.startTime,
      endTime: period.endTime,
      sortOrder: String(period.sortOrder),
      isBreak: period.isBreak,
    });
  };

  const handleCancelEdit = () => setEditingId(null);

  const handleSaveEdit = (e, periodId) => {
    e.preventDefault();
    if (!editForm.name.trim()) return;
    updateMutation.mutate({
      id: periodId,
      name: editForm.name.trim(),
      startTime: editForm.startTime,
      endTime: editForm.endTime,
      sortOrder: Number(editForm.sortOrder) || 0,
      isBreak: editForm.isBreak,
    });
  };

  const handleDelete = async (period) => {
    const ok = await confirm({
      title: 'Remove this period?',
      message: `Remove "${period.name}"? This also clears it from every class's timetable grid.`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(period.id);
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><TimetableIcon /></span>
        <div className="page-header-text">
          <h2>Timetable Periods</h2>
          <p className="page-subhead">
            Define the school's bell schedule — the periods (and breaks) every class's weekly timetable grid is built
            from. Set this up once for the whole school; every class&apos;s timetable then picks from the same list of
            periods.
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

      <PageCard>
        <PageCard.Header>
          <form className="inline-form" onSubmit={handleAdd}>
            <div className="form-field">
              <label htmlFor="period-name">Add a period</label>
              <input
                id="period-name"
                placeholder="e.g. Period 1, Break, Lunch"
                value={newForm.name}
                onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
                disabled={createMutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="period-start">Start</label>
              <input
                id="period-start"
                type="time"
                value={newForm.startTime}
                onChange={(e) => setNewForm({ ...newForm, startTime: e.target.value })}
                disabled={createMutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="period-end">End</label>
              <input
                id="period-end"
                type="time"
                value={newForm.endTime}
                onChange={(e) => setNewForm({ ...newForm, endTime: e.target.value })}
                disabled={createMutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="period-order">Order</label>
              <input
                id="period-order"
                type="number"
                step="1"
                value={newForm.sortOrder}
                onChange={(e) => setNewForm({ ...newForm, sortOrder: e.target.value })}
                disabled={createMutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="period-break">
                <input
                  id="period-break"
                  type="checkbox"
                  checked={newForm.isBreak}
                  onChange={(e) => setNewForm({ ...newForm, isBreak: e.target.checked })}
                  disabled={createMutation.isPending}
                />
                {' '}Break/lunch (not a teaching period)
              </label>
            </div>
            <button type="submit" disabled={createMutation.isPending || !newForm.name.trim()}>
              Add period
            </button>
          </form>
        </PageCard.Header>

        <PageCard.Body flush>
          {isLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>#</th><th>Name</th><th>Start</th><th>End</th><th>Order</th><th>Type</th><th></th></tr>
                </thead>
                <tbody>
                  {periods.map((period, index) => (
                    <tr key={period.id}>
                      <td className="cell-muted">{index + 1}</td>
                      {editingId === period.id ? (
                        <td colSpan={6}>
                          <form className="inline-form" onSubmit={(e) => handleSaveEdit(e, period.id)}>
                            <input
                              value={editForm.name}
                              onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
                              disabled={updateMutation.isPending}
                              autoFocus
                            />
                            <input
                              type="time"
                              value={editForm.startTime}
                              onChange={(e) => setEditForm((prev) => ({ ...prev, startTime: e.target.value }))}
                              disabled={updateMutation.isPending}
                            />
                            <input
                              type="time"
                              value={editForm.endTime}
                              onChange={(e) => setEditForm((prev) => ({ ...prev, endTime: e.target.value }))}
                              disabled={updateMutation.isPending}
                            />
                            <input
                              type="number"
                              step="1"
                              value={editForm.sortOrder}
                              onChange={(e) => setEditForm((prev) => ({ ...prev, sortOrder: e.target.value }))}
                              disabled={updateMutation.isPending}
                            />
                            <label>
                              <input
                                type="checkbox"
                                checked={editForm.isBreak}
                                onChange={(e) => setEditForm((prev) => ({ ...prev, isBreak: e.target.checked }))}
                                disabled={updateMutation.isPending}
                              />
                              {' '}Break
                            </label>
                            <button type="submit" disabled={updateMutation.isPending || !editForm.name.trim()}>
                              Save
                            </button>
                            <button type="button" onClick={handleCancelEdit} disabled={updateMutation.isPending}>
                              Cancel
                            </button>
                          </form>
                        </td>
                      ) : (
                        <>
                          <td>{period.name}</td>
                          <td className="cell-muted">{period.startTime}</td>
                          <td className="cell-muted">{period.endTime}</td>
                          <td className="cell-muted">{period.sortOrder}</td>
                          <td>{period.isBreak ? <span className="badge badge-status-withdrawn">Break</span> : <span className="cell-muted">Teaching</span>}</td>
                          <td>
                            <div className="row-actions">
                              <button
                                type="button"
                                className="row-icon-btn row-icon-btn-edit"
                                onClick={() => handleStartEdit(period)}
                                aria-label={`Edit ${period.name}`}
                                title="Edit"
                              >
                                <PencilIcon />
                              </button>
                              <button
                                type="button"
                                className="row-icon-btn row-icon-btn-delete"
                                onClick={() => handleDelete(period)}
                                aria-label={`Remove ${period.name}`}
                                title="Remove"
                              >
                                <TrashIcon />
                              </button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                  {periods.length === 0 && (
                    <tr>
                      <td colSpan={7} className="cell-muted">No periods yet — add one above.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
