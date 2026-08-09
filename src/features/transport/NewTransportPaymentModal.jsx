import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { SearchableSelect } from '../../components/SearchableSelect';
import { CashAccountSelect } from '../accounting/CashAccountSelect';
import { fetchTransportInvoices, recordTransportPayment, fetchStudentTransport } from './api';
import { fetchStudents } from '../students/api';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';
import { describeNotifications } from '../financials/notifications';
import { TransportReceiptPreviewModal } from './TransportReceiptPreviewModal';
import { formatDate } from '../../lib/formatDate';
import { formatGHS } from '../../lib/formatCurrency';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];
const emptyPaymentForm = {
  amount: '', method: 'CASH', paidDate: new Date().toISOString().slice(0, 10), reference: '', notes: '', cashAccountId: '',
};

// studentQueue (optional): a list of studentIds to walk through one after
// another — used right after a bulk subscribe so payment collection follows
// on immediately, without the admin having to search each student back up.
// When present, the student picker is replaced by a "N of M" progress row
// with a Skip action; recording a payment (or skipping) advances to the next
// student automatically, closing the modal once the queue is exhausted.
export function NewTransportPaymentModal({
  open, onClose, onRecorded, studentQueue, onQueueComplete,
}) {
  const toast = useToast();
  const queryClient = useQueryClient();

  const isQueueMode = Array.isArray(studentQueue) && studentQueue.length > 0;

  const [queueIndex, setQueueIndex] = useState(0);
  const [studentId, setStudentId] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [paymentForm, setPaymentForm] = useState(emptyPaymentForm);
  const [lastResult, setLastResult] = useState(null);
  const [previewPaymentId, setPreviewPaymentId] = useState(null);

  // Re-seed whenever the modal is (re)opened — studentQueue is treated as
  // fixed for the lifetime of one open modal, so this only needs to key off
  // `open` itself rather than the (possibly-new-reference) queue array.
  useEffect(() => {
    if (!open) return;
    setQueueIndex(0);
    setStudentId(isQueueMode ? studentQueue[0] : '');
    setInvoiceId('');
    setPaymentForm(emptyPaymentForm);
    setLastResult(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const { data: students = EMPTY_ARRAY } = useQuery({ queryKey: ['students', 'ACTIVE'], queryFn: () => fetchStudents('ACTIVE') });
  // Only students subscribed to transport can have an invoice to pay —
  // searching the whole school here would just be full of students who
  // could never have a result.
  const { data: transportRoster = EMPTY_ARRAY } = useQuery({ queryKey: ['student-transport'], queryFn: () => fetchStudentTransport() });
  const subscribedStudentIds = new Set(transportRoster.map((r) => r.studentId));
  const studentOptions = students
    .filter((s) => subscribedStudentIds.has(s.id))
    .map((s) => ({ value: s.id, label: `${s.fullName} (${s.studentNumber})` }));
  const currentStudentLabel = studentOptions.find((o) => o.value === studentId)?.label || '';

  const { data: invoices = EMPTY_ARRAY, isLoading: invoicesLoading } = useQuery({
    queryKey: ['transport-invoices', 'student', studentId],
    queryFn: () => fetchTransportInvoices({ studentId }),
    enabled: !!studentId,
  });
  const outstandingInvoices = invoices.filter((i) => i.status !== 'PAID');
  const selectedInvoice = outstandingInvoices.find((i) => i.id === invoiceId);

  const resetForNewStudent = () => {
    setInvoiceId('');
    setPaymentForm(emptyPaymentForm);
    setLastResult(null);
  };

  const handleClose = () => {
    setStudentId('');
    resetForNewStudent();
    onClose();
  };

  const advanceQueue = () => {
    const nextIndex = queueIndex + 1;
    if (nextIndex < studentQueue.length) {
      setQueueIndex(nextIndex);
      setStudentId(studentQueue[nextIndex]);
      resetForNewStudent();
    } else {
      onQueueComplete?.();
      handleClose();
    }
  };

  const handleDone = () => {
    queryClient.invalidateQueries({ queryKey: ['transport-payments'] });
    queryClient.invalidateQueries({ queryKey: ['transport-invoices'] });
    queryClient.invalidateQueries({ queryKey: ['student-transport'] });
    onRecorded();
    if (isQueueMode) advanceQueue();
    else handleClose();
  };

  const handleSkip = () => {
    if (isQueueMode) advanceQueue();
  };

  const pickInvoice = (invoice) => {
    setInvoiceId(invoice.id);
    setPaymentForm({ ...emptyPaymentForm, amount: (invoice.balancePesewas / 100).toFixed(2) });
  };

  const paymentMutation = useMutation({
    mutationFn: (payload) => recordTransportPayment(invoiceId, payload),
    onSuccess: (result) => {
      setLastResult(result);
      const notificationSummary = describeNotifications(result.notifications);
      toast.success(`Payment recorded — receipt ${result.payment.receiptNumber}.${notificationSummary ? ` ${notificationSummary}.` : ''}`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to record payment.')),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!invoiceId || !paymentForm.amount || !paymentForm.cashAccountId) return;
    const amountPesewas = Math.round(Number(paymentForm.amount) * 100);
    if (Number.isNaN(amountPesewas) || amountPesewas <= 0) return;
    paymentMutation.mutate({
      amountPesewas,
      method: paymentForm.method,
      paidDate: paymentForm.paidDate,
      reference: paymentForm.reference || undefined,
      notes: paymentForm.notes || undefined,
      cashAccountId: paymentForm.cashAccountId,
    });
  };

  const isLastInQueue = !isQueueMode || queueIndex + 1 >= studentQueue.length;
  // A queue of exactly one (e.g. "Take payment" on a single subscription
  // row) doesn't need "1 of 1" progress chrome or a Skip action — those only
  // earn their keep once there's actually more than one student to page
  // through, as after a bulk subscribe.
  const isMultiQueue = isQueueMode && studentQueue.length > 1;

  return (
    <>
      <Modal
        open={open}
        onClose={handleClose}
        title={isMultiQueue ? `Record transport payment (${queueIndex + 1} of ${studentQueue.length})` : 'Record transport payment'}
        wide
        tall
      >
        {!lastResult ? (
          <>
            {isQueueMode ? (
              <div className="page-header-row">
                <p className="cell-muted">{currentStudentLabel}</p>
                {isMultiQueue && <button type="button" onClick={handleSkip}>Skip this student</button>}
              </div>
            ) : (
              <div className="form-field transport-payment-student-field">
                <label id="new-transport-payment-student-label">Student</label>
                <SearchableSelect
                  options={studentOptions}
                  value={studentId}
                  onChange={(id) => { setStudentId(id); resetForNewStudent(); }}
                  placeholder="Select student"
                  ariaLabelledBy="new-transport-payment-student-label"
                />
              </div>
            )}

            {studentId && (
              invoicesLoading ? (
                <p className="cell-muted">Loading invoices…</p>
              ) : outstandingInvoices.length === 0 ? (
                <p className="cell-muted">This student has no outstanding transport invoices.</p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Vehicle</th><th>Period</th><th>Due date</th>
                        <th className="cell-amount">Balance</th><th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {outstandingInvoices.map((invoice) => (
                        <tr key={invoice.id} className={invoice.id === invoiceId ? 'row-selected' : undefined}>
                          <td className="cell-muted">{invoice.Vehicle?.name || '—'}</td>
                          <td className="cell-muted">{invoice.periodLabel}</td>
                          <td className="cell-muted">{formatDate(invoice.dueDate)}</td>
                          <td className="cell-amount">{formatGHS(invoice.balancePesewas)}</td>
                          <td>
                            <button type="button" onClick={() => pickInvoice(invoice)} disabled={invoice.id === invoiceId}>
                              {invoice.id === invoiceId ? 'Selected' : 'Select'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}

            {selectedInvoice && (
              <form className="modal-form modal-form-grid" onSubmit={handleSubmit}>
                <div className="form-field">
                  <label htmlFor="new-transport-payment-amount">Amount paid (GH₵)</label>
                  <input
                    id="new-transport-payment-amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                    disabled={paymentMutation.isPending}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="new-transport-payment-method">Mode of payment</label>
                  <select
                    id="new-transport-payment-method"
                    value={paymentForm.method}
                    onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value })}
                    disabled={paymentMutation.isPending}
                  >
                    {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="new-transport-payment-cash-account">Cash/bank account</label>
                  <CashAccountSelect
                    id="new-transport-payment-cash-account"
                    value={paymentForm.cashAccountId}
                    onChange={(cashAccountId) => setPaymentForm({ ...paymentForm, cashAccountId })}
                    disabled={paymentMutation.isPending}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="new-transport-payment-date">Date of payment</label>
                  <DatePicker
                    id="new-transport-payment-date"
                    value={paymentForm.paidDate}
                    onChange={(e) => setPaymentForm({ ...paymentForm, paidDate: e.target.value })}
                    disabled={paymentMutation.isPending}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="new-transport-payment-reference">Reference (optional)</label>
                  <input
                    id="new-transport-payment-reference"
                    value={paymentForm.reference}
                    onChange={(e) => setPaymentForm({ ...paymentForm, reference: e.target.value })}
                    disabled={paymentMutation.isPending}
                  />
                </div>
                <div className="form-field form-field-span-2">
                  <label htmlFor="new-transport-payment-notes">Notes (optional)</label>
                  <input
                    id="new-transport-payment-notes"
                    value={paymentForm.notes}
                    onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                    disabled={paymentMutation.isPending}
                  />
                </div>
                <div className="modal-actions">
                  <button type="submit" disabled={paymentMutation.isPending || !paymentForm.amount || !paymentForm.cashAccountId}>
                    {paymentMutation.isPending ? 'Recording…' : 'Record payment'}
                  </button>
                </div>
              </form>
            )}
          </>
        ) : (
          <div className="ledger-section ledger-section-flush">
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
              <button type="button" onClick={() => setPreviewPaymentId(lastResult.payment.id)}>View receipt</button>
              <button type="button" onClick={handleDone}>{isLastInQueue ? 'Done' : 'Next student'}</button>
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
