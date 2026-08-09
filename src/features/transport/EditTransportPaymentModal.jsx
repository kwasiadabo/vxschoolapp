import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { CashAccountSelect } from '../accounting/CashAccountSelect';
import { updateTransportPayment } from './api';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';
import { TransportReceiptPreviewModal } from './TransportReceiptPreviewModal';
import { describeNotifications } from '../financials/notifications';
import { formatGHS } from '../../lib/formatCurrency';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { DatePicker } from '../../components/DatePicker';

// A one-word or three-word "reason" isn't an audit trail — require an
// actual explanation, mirroring the backend's validateTransportPaymentUpdate.
const MIN_REASON_WORDS = 4;

function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function EditTransportPaymentModal({ payment, onClose, onUpdated }) {
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [lastResult, setLastResult] = useState(null);
  const [previewPaymentId, setPreviewPaymentId] = useState(null);

  useEffect(() => {
    if (payment) {
      setForm({
        amount: (payment.amountPesewas / 100).toString(),
        method: payment.method,
        paidDate: payment.paidDate,
        reference: payment.reference || '',
        notes: payment.notes || '',
        cashAccountId: payment.cashAccountId || '',
        reason: '',
      });
      setLastResult(null);
    } else {
      setForm(null);
    }
  }, [payment]);

  const updateMutation = useMutation({
    mutationFn: (payload) => updateTransportPayment(payment.id, payload),
    onSuccess: (result) => {
      setLastResult(result);
      const notificationSummary = describeNotifications(result.notifications);
      toast.success(`Payment corrected — receipt ${result.payment.receiptNumber} updated.${notificationSummary ? ` ${notificationSummary}.` : ''}`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update payment.')),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.amount || countWords(form.reason) < MIN_REASON_WORDS) return;
    const amountPesewas = Math.round(Number(form.amount) * 100);
    if (Number.isNaN(amountPesewas) || amountPesewas <= 0) return;

    updateMutation.mutate({
      amountPesewas,
      method: form.method,
      paidDate: form.paidDate,
      reference: form.reference || undefined,
      notes: form.notes || undefined,
      cashAccountId: form.cashAccountId,
      reason: form.reason.trim(),
    });
  };

  const handleDone = () => {
    onUpdated();
    onClose();
  };

  return (
    <>
      <Modal open={!!payment} onClose={onClose} title={payment ? `Edit payment — ${payment.receiptNumber}` : 'Edit payment'} xwide>
        {form && !lastResult && (
          <form className="modal-form modal-form-grid modal-form-grid-3" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="edit-transport-payment-amount">Amount paid (GH₵)</label>
              <input
                id="edit-transport-payment-amount"
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                disabled={updateMutation.isPending}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="edit-transport-payment-method">Mode of payment</label>
              <select
                id="edit-transport-payment-method"
                value={form.method}
                onChange={(e) => setForm({ ...form, method: e.target.value })}
                disabled={updateMutation.isPending}
              >
                {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="edit-transport-payment-cash-account">Cash/bank account</label>
              <CashAccountSelect
                id="edit-transport-payment-cash-account"
                value={form.cashAccountId}
                onChange={(cashAccountId) => setForm({ ...form, cashAccountId })}
                disabled={updateMutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="edit-transport-payment-date">Date of payment</label>
              <DatePicker
                id="edit-transport-payment-date"
                value={form.paidDate}
                onChange={(e) => setForm({ ...form, paidDate: e.target.value })}
                disabled={updateMutation.isPending}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="edit-transport-payment-reference">Reference (optional)</label>
              <input
                id="edit-transport-payment-reference"
                value={form.reference}
                onChange={(e) => setForm({ ...form, reference: e.target.value })}
                disabled={updateMutation.isPending}
              />
            </div>
            <div className="form-field form-field-span-2">
              <label htmlFor="edit-transport-payment-notes">Notes (optional)</label>
              <input
                id="edit-transport-payment-notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                disabled={updateMutation.isPending}
              />
            </div>
            <div className="form-field form-field-span-2">
              <label htmlFor="edit-transport-payment-reason">Reason for change</label>
              <textarea
                id="edit-transport-payment-reason"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                disabled={updateMutation.isPending}
                rows={2}
                placeholder="e.g. Wrong amount entered — corrected from cashier's counted cash"
                required
              />
              <p className="form-field-hint">
                {countWords(form.reason) < MIN_REASON_WORDS
                  ? `Give a clear reason, more than 3 words (${countWords(form.reason)} so far).`
                  : `${countWords(form.reason)} words.`}
              </p>
            </div>
            <p className="form-field-hint form-field-span-2">
              Saving keeps the same receipt number, updates its contents, and re-sends it to the student&apos;s parents.
            </p>
            <div className="modal-actions">
              <button type="submit" disabled={updateMutation.isPending || !form.amount || !form.cashAccountId || countWords(form.reason) < MIN_REASON_WORDS}>
                {updateMutation.isPending ? 'Saving…' : 'Save correction'}
              </button>
            </div>
          </form>
        )}

        {lastResult && (
          <div className="ledger-section ledger-section-flush">
            <h4>Payment corrected</h4>
            <div className="ledger-list">
              <div className="ledger-row">
                <span className="cell-muted">Receipt number</span>
                <strong>{lastResult.payment.receiptNumber}</strong>
              </div>
              <div className="ledger-row">
                <span className="cell-muted">Balance after payment</span>
                <strong>{lastResult.balancePesewas > 0 ? formatGHS(lastResult.balancePesewas) : 'Paid in full'}</strong>
              </div>
              <div className="ledger-row">
                <span className="cell-muted">Notifications</span>
                <span>{describeNotifications(lastResult.notifications)}</span>
              </div>
            </div>

            {lastResult.confirmation?.confirmed && (
              <p className="form-field-hint">This subscription is now confirmed and back on the daily roster.</p>
            )}
            {lastResult.confirmation?.vehicleFull && (
              <p className="form-field-hint">
                Payment recorded, but {lastResult.confirmation.vehicleName} is now full — this student could not be
                auto-confirmed. Reassign them to another vehicle under Transport → Subscriptions.
              </p>
            )}

            <div className="modal-actions">
              <button type="button" onClick={() => setPreviewPaymentId(lastResult.payment.id)}>
                View receipt
              </button>
              <button type="button" onClick={handleDone}>
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>

      {previewPaymentId && (
        <TransportReceiptPreviewModal
          paymentId={previewPaymentId}
          receiptNumber={lastResult?.payment.receiptNumber}
          onClose={() => setPreviewPaymentId(null)}
        />
      )}
    </>
  );
}
