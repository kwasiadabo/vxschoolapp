import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { createExpenseRequest, updateExpenseRequest } from './api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { DatePicker } from '../../components/DatePicker';

const today = () => new Date().toISOString().slice(0, 10);
const emptyForm = {
  expenseItemId: '', amount: '', description: '', expenseDate: today(),
};

// One modal for both create (request === null) and edit (request === a
// PENDING row) — the fields are identical, only the submit label and
// mutation differ, so a single component avoids duplicating the form.
export function ExpenseRequestFormModal({
  open, request, expenseItems, onClose, onSaved,
}) {
  const toast = useToast();
  const [form, setForm] = useState(emptyForm);
  const isEdit = !!request;

  useEffect(() => {
    if (!open) return;
    if (request) {
      setForm({
        expenseItemId: request.expenseItemId,
        amount: (request.amountPesewas / 100).toString(),
        description: request.description,
        expenseDate: request.expenseDate,
      });
    } else {
      setForm(emptyForm);
    }
  }, [open, request]);

  const mutation = useMutation({
    mutationFn: (payload) => (isEdit ? updateExpenseRequest(request.id, payload) : createExpenseRequest(payload)),
    onSuccess: () => {
      toast.success(isEdit ? 'Request updated.' : 'Expense request submitted.');
      onSaved();
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err, isEdit ? 'Failed to update request.' : 'Failed to submit request.')),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.expenseItemId || !form.amount || !form.description.trim()) return;
    const amountPesewas = Math.round(Number(form.amount) * 100);
    if (Number.isNaN(amountPesewas) || amountPesewas <= 0) return;

    mutation.mutate({
      expenseItemId: form.expenseItemId,
      amountPesewas,
      description: form.description.trim(),
      expenseDate: form.expenseDate,
    });
  };

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit expense request' : 'New expense request'} wide>
      <form className="modal-form modal-form-grid" onSubmit={handleSubmit}>
        <div className="form-field">
          <label htmlFor="expense-request-item">Expense item</label>
          <select
            id="expense-request-item"
            value={form.expenseItemId}
            onChange={(e) => setForm({ ...form, expenseItemId: e.target.value })}
            disabled={mutation.isPending}
            required
          >
            <option value="" disabled>Select expense item</option>
            {expenseItems.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="expense-request-amount">Amount (GH₵)</label>
          <input
            id="expense-request-amount"
            type="number"
            min="0"
            step="0.01"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            disabled={mutation.isPending}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="expense-request-date">Date</label>
          <DatePicker
            id="expense-request-date"
            value={form.expenseDate}
            onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
            disabled={mutation.isPending}
            required
          />
        </div>
        <div className="form-field form-field-span-2">
          <label htmlFor="expense-request-description">What's this for?</label>
          <input
            id="expense-request-description"
            placeholder="e.g. Replacement bulbs for staff room"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            disabled={mutation.isPending}
            required
          />
        </div>
        <div className="modal-actions">
          <button
            type="submit"
            disabled={mutation.isPending || !form.expenseItemId || !form.amount || !form.description.trim()}
          >
            {mutation.isPending ? 'Saving…' : isEdit ? 'Save changes' : 'Submit request'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
