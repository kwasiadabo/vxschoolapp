import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchInventoryItems, createInventoryItem, updateInventoryItem, deleteInventoryItem,
} from './api';
import { RestockModal } from './RestockModal';
import { StockMovementHistoryModal } from './StockMovementHistoryModal';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { InboxDownIcon, HistoryIcon, PencilIcon, TrashIcon, BoxIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];

const INVENTORY_CATEGORIES = ['UNIFORM', 'TEXTBOOK', 'STATIONERY', 'OTHER'];
const INVENTORY_CATEGORY_LABELS = {
  UNIFORM: 'Uniform',
  TEXTBOOK: 'Textbook',
  STATIONERY: 'Stationery',
  OTHER: 'Other',
};

const emptyForm = { name: '', category: 'OTHER', unit: 'pcs', reorderLevel: '0' };

// Setup for the inventory-request workflow (see Inventory > Requests) —
// mirrors expenses/ExpenseItemsPage.jsx's item CRUD table, with stock level
// and a restock action added since a consumable item also tracks quantity
// on hand, unlike an expense item.
export function InventoryItemsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [newForm, setNewForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(emptyForm);
  const [restockingItem, setRestockingItem] = useState(null);
  const [historyItem, setHistoryItem] = useState(null);

  const { data: items = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['inventory-items'],
    queryFn: fetchInventoryItems,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['inventory-items'] });

  const createMutation = useMutation({
    mutationFn: createInventoryItem,
    onSuccess: () => {
      invalidate();
      setNewForm(emptyForm);
      toast.success('Inventory item added.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to add inventory item.')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updateInventoryItem(id, payload),
    onSuccess: () => {
      invalidate();
      setEditingId(null);
      toast.success('Inventory item updated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update inventory item.')),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteInventoryItem,
    onSuccess: () => {
      invalidate();
      toast.success('Inventory item removed.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to remove inventory item.')),
  });

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newForm.name.trim()) return;
    createMutation.mutate({
      name: newForm.name.trim(),
      category: newForm.category,
      unit: newForm.unit.trim() || 'pcs',
      reorderLevel: Number(newForm.reorderLevel) || 0,
    });
  };

  const handleStartEdit = (item) => {
    setEditingId(item.id);
    setEditForm({
      name: item.name, category: item.category, unit: item.unit, reorderLevel: String(item.reorderLevel),
    });
  };

  const handleCancelEdit = () => setEditingId(null);

  const handleSaveEdit = (e, itemId) => {
    e.preventDefault();
    if (!editForm.name.trim()) return;
    updateMutation.mutate({
      id: itemId,
      name: editForm.name.trim(),
      category: editForm.category,
      unit: editForm.unit.trim() || 'pcs',
      reorderLevel: Number(editForm.reorderLevel) || 0,
    });
  };

  const handleDelete = async (item) => {
    const ok = await confirm({
      title: 'Remove this inventory item?',
      message: `Remove "${item.name}"? This also removes any requests made against it.`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(item.id);
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><BoxIcon /></span>
        <div className="page-header-text">
          <h2>Inventory Item</h2>
          <p className="page-subhead">
            Define the consumables your store carries — uniforms, textbooks, stationery, and anything else staff can
            request from stock. Add received stock here; issuing against an approved request reduces it automatically.
            Each item on the Requests page must pick one of these, so set them up here first.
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
              <label htmlFor="inventory-item-name">Add an inventory item</label>
              <input
                id="inventory-item-name"
                placeholder="e.g. Boys' Uniform (Size 12)"
                value={newForm.name}
                onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
                disabled={createMutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inventory-item-category">Category</label>
              <select
                id="inventory-item-category"
                value={newForm.category}
                onChange={(e) => setNewForm({ ...newForm, category: e.target.value })}
                disabled={createMutation.isPending}
              >
                {INVENTORY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{INVENTORY_CATEGORY_LABELS[c]}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="inventory-item-unit">Unit</label>
              <input
                id="inventory-item-unit"
                placeholder="pcs"
                value={newForm.unit}
                onChange={(e) => setNewForm({ ...newForm, unit: e.target.value })}
                disabled={createMutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inventory-item-reorder">Reorder level</label>
              <input
                id="inventory-item-reorder"
                type="number"
                min="0"
                step="1"
                value={newForm.reorderLevel}
                onChange={(e) => setNewForm({ ...newForm, reorderLevel: e.target.value })}
                disabled={createMutation.isPending}
              />
            </div>
            <button type="submit" disabled={createMutation.isPending || !newForm.name.trim()}>
              Add inventory item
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
                  <tr>
                    <th>#</th><th>Name</th><th>Category</th><th>Unit</th><th>In stock</th><th>Reorder level</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, index) => {
                    const lowStock = item.currentStockQty <= item.reorderLevel;
                    return (
                      <tr key={item.id}>
                        <td className="cell-muted">{index + 1}</td>
                        {editingId === item.id ? (
                          <td colSpan={6}>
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
                                {INVENTORY_CATEGORIES.map((c) => (
                                  <option key={c} value={c}>{INVENTORY_CATEGORY_LABELS[c]}</option>
                                ))}
                              </select>
                              <input
                                value={editForm.unit}
                                onChange={(e) => setEditForm((prev) => ({ ...prev, unit: e.target.value }))}
                                disabled={updateMutation.isPending}
                              />
                              <input
                                type="number"
                                min="0"
                                step="1"
                                value={editForm.reorderLevel}
                                onChange={(e) => setEditForm((prev) => ({ ...prev, reorderLevel: e.target.value }))}
                                disabled={updateMutation.isPending}
                              />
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
                            <td><span className="fee-grid-category-badge">{INVENTORY_CATEGORY_LABELS[item.category]}</span></td>
                            <td className="cell-muted">{item.unit}</td>
                            <td>
                              {item.currentStockQty}
                              {lowStock && <span className="badge badge-status-withdrawn" style={{ marginLeft: 8 }}>Low</span>}
                            </td>
                            <td className="cell-muted">{item.reorderLevel}</td>
                            <td>
                              <div className="row-actions">
                                <button
                                  type="button"
                                  className="row-icon-btn row-icon-btn-transfer"
                                  onClick={() => setRestockingItem(item)}
                                  aria-label={`Add stock for ${item.name}`}
                                  title="Add stock"
                                >
                                  <InboxDownIcon />
                                </button>
                                <button
                                  type="button"
                                  className="row-icon-btn row-icon-btn-view"
                                  onClick={() => setHistoryItem(item)}
                                  aria-label={`View stock history for ${item.name}`}
                                  title="History"
                                >
                                  <HistoryIcon />
                                </button>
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
                    );
                  })}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={7} className="cell-muted">No inventory items yet — add one above.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <RestockModal
        item={restockingItem}
        onClose={() => setRestockingItem(null)}
        onRestocked={invalidate}
      />
      <StockMovementHistoryModal
        item={historyItem}
        onClose={() => setHistoryItem(null)}
      />
    </div>
  );
}
