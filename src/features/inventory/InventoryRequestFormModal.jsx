import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { createInventoryRequest, updateInventoryRequest } from './api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const emptyForm = { inventoryItemId: '', quantity: '', purpose: '' };

// One modal for both create (request === null) and edit (request === a
// PENDING row) — mirrors expenses/ExpenseRequestFormModal.jsx.
export function InventoryRequestFormModal({
  open, request, inventoryItems, onClose, onSaved,
}) {
  const toast = useToast();
  const [form, setForm] = useState(emptyForm);
  const isEdit = !!request;

  useEffect(() => {
    if (!open) return;
    if (request) {
      setForm({
        inventoryItemId: request.inventoryItemId,
        quantity: String(request.quantity),
        purpose: request.purpose,
      });
    } else {
      setForm(emptyForm);
    }
  }, [open, request]);

  const mutation = useMutation({
    mutationFn: (payload) => (isEdit ? updateInventoryRequest(request.id, payload) : createInventoryRequest(payload)),
    onSuccess: () => {
      toast.success(isEdit ? 'Request updated.' : 'Inventory request submitted.');
      onSaved();
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err, isEdit ? 'Failed to update request.' : 'Failed to submit request.')),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.inventoryItemId || !form.quantity || !form.purpose.trim()) return;
    const quantity = Number(form.quantity);
    if (Number.isNaN(quantity) || quantity <= 0) return;

    mutation.mutate({
      inventoryItemId: form.inventoryItemId,
      quantity,
      purpose: form.purpose.trim(),
    });
  };

  const selectedItem = inventoryItems.find((i) => i.id === form.inventoryItemId);

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit inventory request' : 'New inventory request'} wide>
      <form className="modal-form modal-form-grid" onSubmit={handleSubmit}>
        <div className="form-field">
          <label htmlFor="inventory-request-item">Item</label>
          <select
            id="inventory-request-item"
            value={form.inventoryItemId}
            onChange={(e) => setForm({ ...form, inventoryItemId: e.target.value })}
            disabled={mutation.isPending}
            required
          >
            <option value="" disabled>Select item</option>
            {inventoryItems.map((item) => (
              <option key={item.id} value={item.id}>{item.name} ({item.currentStockQty} {item.unit} in stock)</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="inventory-request-quantity">Quantity{selectedItem ? ` (${selectedItem.unit})` : ''}</label>
          <input
            id="inventory-request-quantity"
            type="number"
            min="1"
            step="1"
            value={form.quantity}
            onChange={(e) => setForm({ ...form, quantity: e.target.value })}
            disabled={mutation.isPending}
            required
          />
        </div>
        <div className="form-field form-field-span-2">
          <label htmlFor="inventory-request-purpose">What's this for?</label>
          <input
            id="inventory-request-purpose"
            placeholder="e.g. New admission — Basic 2, size 10 uniform"
            value={form.purpose}
            onChange={(e) => setForm({ ...form, purpose: e.target.value })}
            disabled={mutation.isPending}
            required
          />
        </div>
        <div className="modal-actions">
          <button
            type="submit"
            disabled={mutation.isPending || !form.inventoryItemId || !form.quantity || !form.purpose.trim()}
          >
            {mutation.isPending ? 'Saving…' : isEdit ? 'Save changes' : 'Submit request'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
