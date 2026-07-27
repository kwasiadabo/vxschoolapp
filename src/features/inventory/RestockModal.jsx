import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { restockInventoryItem } from './api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

// `item` is the InventoryItem row being restocked, or null when closed.
export function RestockModal({ item, onClose, onRestocked }) {
  const toast = useToast();
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (item) {
      setQuantity('');
      setNote('');
    }
  }, [item]);

  const mutation = useMutation({
    mutationFn: (payload) => restockInventoryItem(item.id, payload),
    onSuccess: (updated) => {
      toast.success(`Stock updated — ${updated.currentStockQty} ${updated.unit} of "${updated.name}" now in store.`);
      onRestocked();
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update stock.')),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const qty = Number(quantity);
    if (!qty || qty <= 0) return;
    mutation.mutate({ quantity: qty, note: note.trim() || undefined });
  };

  return (
    <Modal open={!!item} onClose={onClose} title={item ? `Add stock — ${item.name}` : 'Add stock'}>
      {item && (
        <>
          <p className="cell-muted">Currently {item.currentStockQty} {item.unit} in store.</p>
          <form className="modal-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="restock-quantity">Quantity received</label>
              <input
                id="restock-quantity"
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                disabled={mutation.isPending}
                required
                autoFocus
              />
            </div>
            <div className="form-field">
              <label htmlFor="restock-note">Note (optional)</label>
              <input
                id="restock-note"
                placeholder="e.g. PO #1234 - ABC Suppliers"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={mutation.isPending}
              />
            </div>
            <div className="modal-actions">
              <button type="submit" disabled={mutation.isPending || !quantity || Number(quantity) <= 0}>
                {mutation.isPending ? 'Saving…' : 'Add to stock'}
              </button>
            </div>
          </form>
        </>
      )}
    </Modal>
  );
}
