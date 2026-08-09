import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { DatePicker } from '../../components/DatePicker';
import { CashAccountSelect } from '../accounting/CashAccountSelect';
import { markExpenseRequestPaid } from './api';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';
import { formatGHS } from '../../lib/formatCurrency';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const today = () => new Date().toISOString().slice(0, 10);
const emptyForm = {
  paymentMethod: 'CASH', paymentReference: '', paidDate: today(), cashAccountId: '',
};

// `request` is the APPROVED-but-UNPAID row being paid out, or null when
// closed — the second, separate step after approval: cash actually leaving
// a named account (Dr Accounts Payable / Cr that account), clearing the
// liability approval recognized.
export function MarkExpensePaidModal({ request, onClose, onPaid }) {
  const toast = useToast();
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (request) setForm(emptyForm);
  }, [request]);

  const mutation = useMutation({
    mutationFn: (payload) => markExpenseRequestPaid(request.id, payload),
    onSuccess: () => {
      toast.success('Expense marked paid.');
      onPaid();
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to mark expense paid.')),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    mutation.mutate({
      paymentMethod: form.paymentMethod,
      paymentReference: form.paymentReference || undefined,
      paidDate: form.paidDate,
      cashAccountId: form.cashAccountId,
    });
  };

  return (
    <Modal open={!!request} onClose={onClose} title={request ? `Mark paid — ${request.ExpenseItem?.name}` : 'Mark paid'} wide>
      {request && (
        <>
          <p className="cell-muted">
            {request.description} · {formatGHS(request.amountPesewas)}
          </p>
          <form className="modal-form modal-form-grid" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="pay-expense-method">Paid via</label>
              <select
                id="pay-expense-method"
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                disabled={mutation.isPending}
              >
                {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="pay-expense-cash-account">Cash/bank account</label>
              <CashAccountSelect
                id="pay-expense-cash-account"
                value={form.cashAccountId}
                onChange={(cashAccountId) => setForm({ ...form, cashAccountId })}
                disabled={mutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="pay-expense-date">Date paid</label>
              <DatePicker
                id="pay-expense-date"
                value={form.paidDate}
                onChange={(e) => setForm({ ...form, paidDate: e.target.value })}
                disabled={mutation.isPending}
                required
              />
            </div>
            <div className="form-field form-field-span-2">
              <label htmlFor="pay-expense-reference">Reference (optional)</label>
              <input
                id="pay-expense-reference"
                placeholder="e.g. vendor receipt/invoice number"
                value={form.paymentReference}
                onChange={(e) => setForm({ ...form, paymentReference: e.target.value })}
                disabled={mutation.isPending}
              />
            </div>
            <div className="modal-actions">
              <button type="submit" disabled={mutation.isPending || !form.cashAccountId}>
                {mutation.isPending ? 'Saving…' : 'Mark paid'}
              </button>
            </div>
          </form>
        </>
      )}
    </Modal>
  );
}
