import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { CashAccountSelect } from '../accounting/CashAccountSelect';
import { recordLevyPayment } from './api';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';
import { describeNotifications } from '../financials/notifications';
import { LevyReceiptPreviewModal } from './LevyReceiptPreviewModal';
import { formatGHS } from '../../lib/formatCurrency';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { DatePicker } from '../../components/DatePicker';

const emptyForm = {
  amount: '',
  method: 'CASH',
  paidDate: new Date().toISOString().slice(0, 10),
  reference: '',
  notes: '',
  cashAccountId: '',
};

function classLabel(classInfo) {
  if (!classInfo) return 'No class assigned';
  return classInfo.levelName ? `${classInfo.className} (${classInfo.levelName})` : classInfo.className;
}

// `row` is one entry from getLevyCollection — the student is already known
// (picked from the collection sheet), so unlike NewPaymentModal there's no
// student search: this is a single-purpose "record a payment for this
// student against this levy" form.
export function NewLevyPaymentModal({
  levy, row, onClose, onRecorded,
}) {
  const { user } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState(emptyForm);
  const [lastResult, setLastResult] = useState(null);
  const [previewPaymentId, setPreviewPaymentId] = useState(null);

  useEffect(() => {
    if (row) {
      setForm({
        ...emptyForm,
        amount: row.balancePesewas > 0 ? (row.balancePesewas / 100).toString() : '',
      });
      setLastResult(null);
    }
  }, [row]);

  const recordPaymentMutation = useMutation({
    mutationFn: (payload) => recordLevyPayment(levy.id, row.student.id, payload),
    onSuccess: (result) => {
      setLastResult(result);
      const notificationSummary = describeNotifications(result.notifications);
      toast.success(`Payment recorded — receipt ${result.payment.receiptNumber}.${notificationSummary ? ` ${notificationSummary}.` : ''}`);
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to record payment.'));
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.amount) return;
    const amountPesewas = Math.round(Number(form.amount) * 100);
    if (Number.isNaN(amountPesewas) || amountPesewas <= 0) return;

    recordPaymentMutation.mutate({
      amountPesewas,
      method: form.method,
      paidDate: form.paidDate,
      reference: form.reference || undefined,
      notes: form.notes || undefined,
      cashAccountId: form.cashAccountId,
    });
  };

  const handleDone = () => {
    onRecorded();
    onClose();
  };

  return (
    <>
      <Modal open={!!row} onClose={onClose} title={levy ? `Record payment — ${levy.name}` : 'Record payment'} wide>
        {row && (
          <>
            <div className="student-summary-card">
              <span className="avatar avatar-md">
                {row.student.photoUrl ? <img src={row.student.photoUrl} alt="" /> : row.student.fullName.charAt(0)}
              </span>
              <div className="student-summary-info">
                <p className="student-summary-name">
                  {row.student.fullName} <span className="cell-muted">({row.student.studentNumber})</span>
                </p>
                <div className="student-summary-meta">
                  <span>{classLabel(row.classInfo)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Owed {formatGHS(row.owedPesewas)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Paid {formatGHS(row.paidPesewas)}</span>
                </div>
              </div>
            </div>

            <div className="ledger-section ledger-section-flush">
              <div className="ledger-balance">
                <span>{row.balancePesewas > 0 ? 'Balance owing' : 'Balance'}</span>
                <span className="ledger-balance-amount">{formatGHS(Math.abs(row.balancePesewas))}</span>
              </div>
            </div>

            {!lastResult && (
              <form className="modal-form modal-form-grid" onSubmit={handleSubmit}>
                <div className="form-field">
                  <label htmlFor="levy-payment-amount">Amount paid (GH₵)</label>
                  <input
                    id="levy-payment-amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    disabled={recordPaymentMutation.isPending}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="levy-payment-method">Mode of payment</label>
                  <select
                    id="levy-payment-method"
                    value={form.method}
                    onChange={(e) => setForm({ ...form, method: e.target.value })}
                    disabled={recordPaymentMutation.isPending}
                  >
                    {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="levy-payment-cash-account">Cash/bank account</label>
                  <CashAccountSelect
                    id="levy-payment-cash-account"
                    value={form.cashAccountId}
                    onChange={(cashAccountId) => setForm({ ...form, cashAccountId })}
                    disabled={recordPaymentMutation.isPending}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="levy-payment-date">Date of payment</label>
                  <DatePicker
                    id="levy-payment-date"
                    value={form.paidDate}
                    onChange={(e) => setForm({ ...form, paidDate: e.target.value })}
                    disabled={recordPaymentMutation.isPending}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="levy-payment-reference">Reference (optional)</label>
                  <input
                    id="levy-payment-reference"
                    value={form.reference}
                    onChange={(e) => setForm({ ...form, reference: e.target.value })}
                    disabled={recordPaymentMutation.isPending}
                  />
                </div>
                <div className="form-field form-field-span-2">
                  <label htmlFor="levy-payment-notes">Notes (optional)</label>
                  <input
                    id="levy-payment-notes"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    disabled={recordPaymentMutation.isPending}
                  />
                </div>
                <div className="modal-actions">
                  <button type="submit" disabled={recordPaymentMutation.isPending || !form.amount || !form.cashAccountId}>
                    {recordPaymentMutation.isPending ? 'Recording…' : 'Record payment'}
                  </button>
                </div>
              </form>
            )}

            {lastResult && (
              <div className="ledger-section">
                <h4>Payment recorded</h4>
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
                    <span className="cell-muted">Issued by</span>
                    <span>{user?.fullName || user?.email}</span>
                  </div>
                  <div className="ledger-row">
                    <span className="cell-muted">Notifications</span>
                    <span>{describeNotifications(lastResult.notifications)}</span>
                  </div>
                </div>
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
          </>
        )}
      </Modal>

      {previewPaymentId && (
        <LevyReceiptPreviewModal
          paymentId={previewPaymentId}
          receiptNumber={lastResult?.payment.receiptNumber}
          onClose={() => setPreviewPaymentId(null)}
        />
      )}
    </>
  );
}
