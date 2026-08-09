import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchExpenseItems, createExpenseItem, updateExpenseItem, deleteExpenseItem,
} from './api';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PencilIcon, TrashIcon, TagMinusIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];

const EXPENSE_CATEGORIES = ['UTILITIES', 'SUPPLIES', 'MAINTENANCE', 'TRANSPORT', 'SALARIES', 'OTHER'];
const EXPENSE_CATEGORY_LABELS = {
  UTILITIES: 'Utilities',
  SUPPLIES: 'Supplies',
  MAINTENANCE: 'Maintenance',
  TRANSPORT: 'Transport',
  SALARIES: 'Salaries',
  OTHER: 'Other',
};

// Setup for the expense-request workflow (see Expenses > Requests) — mirrors
// fees/FeesPage.jsx's fee-item CRUD table exactly, just without the
// fee-amount grid (an expense item has no per-class/term amount matrix).
export function ExpenseItemsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('OTHER');
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', category: 'OTHER' });

  const { data: items = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['expense-items'],
    queryFn: fetchExpenseItems,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['expense-items'] });

  const createMutation = useMutation({
    mutationFn: createExpenseItem,
    onSuccess: () => {
      invalidate();
      setNewName('');
      setNewCategory('OTHER');
      toast.success('Expense item added.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to add expense item.')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, name, category }) => updateExpenseItem(id, { name, category }),
    onSuccess: () => {
      invalidate();
      setEditingId(null);
      toast.success('Expense item updated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update expense item.')),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteExpenseItem,
    onSuccess: () => {
      invalidate();
      toast.success('Expense item removed.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to remove expense item.')),
  });

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    createMutation.mutate({ name: newName.trim(), category: newCategory });
  };

  const handleStartEdit = (item) => {
    setEditingId(item.id);
    setEditForm({ name: item.name, category: item.category });
  };

  const handleCancelEdit = () => setEditingId(null);

  const handleSaveEdit = (e, itemId) => {
    e.preventDefault();
    if (!editForm.name.trim()) return;
    updateMutation.mutate({ id: itemId, name: editForm.name.trim(), category: editForm.category });
  };

  const handleDelete = async (item) => {
    const ok = await confirm({
      title: 'Remove this expense item?',
      message: `Remove "${item.name}"? This also removes any expense requests made against it.`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(item.id);
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><TagMinusIcon /></span>
        <div className="page-header-text">
          <h2>Expense Item</h2>
          <p className="page-subhead">
            Define the expense items your school spends on — utilities, supplies, maintenance, and anything else staff
            can request against. Each request on the Requests page must pick one of these items, so set them up here
            first.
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
              <label htmlFor="expense-item-name">Add an expense item</label>
              <input
                id="expense-item-name"
                placeholder="e.g. Electricity Bill, Stationery"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                disabled={createMutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="expense-item-category">Category</label>
              <select
                id="expense-item-category"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                disabled={createMutation.isPending}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{EXPENSE_CATEGORY_LABELS[c]}</option>
                ))}
              </select>
            </div>
            <button type="submit" disabled={createMutation.isPending || !newName.trim()}>
              Add expense item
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
                  <tr><th>#</th><th>Name</th><th>Category</th><th></th></tr>
                </thead>
                <tbody>
                  {items.map((item, index) => (
                    <tr key={item.id}>
                      <td className="cell-muted">{index + 1}</td>
                      {editingId === item.id ? (
                        <td colSpan={3}>
                          <form className="inline-form" onSubmit={(e) => handleSaveEdit(e, item.id)}>
                            <input
                              value={editForm.name}
                              onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
                              disabled={updateMutation.isPending}
                              autoFocus
                            />
                            <select
                              value={editForm.category}
                              onChange={(e) => setEditForm((prev) => ({ ...prev, category: e.target.value }))}
                              disabled={updateMutation.isPending}
                            >
                              {EXPENSE_CATEGORIES.map((c) => (
                                <option key={c} value={c}>{EXPENSE_CATEGORY_LABELS[c]}</option>
                              ))}
                            </select>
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
                          <td>{item.name}</td>
                          <td><span className="fee-grid-category-badge">{EXPENSE_CATEGORY_LABELS[item.category]}</span></td>
                          <td>
                            <div className="row-actions">
                              <button
                                type="button"
                                className="row-icon-btn row-icon-btn-edit"
                                onClick={() => handleStartEdit(item)}
                                aria-label={`Edit ${item.name}`}
                                title="Edit"
                              >
                                <PencilIcon />
                              </button>
                              <button
                                type="button"
                                className="row-icon-btn row-icon-btn-delete"
                                onClick={() => handleDelete(item)}
                                aria-label={`Remove ${item.name}`}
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
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={4} className="cell-muted">No expense items yet — add one above.</td>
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
