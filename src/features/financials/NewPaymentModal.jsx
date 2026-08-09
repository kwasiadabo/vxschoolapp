import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { SearchableSelect } from '../../components/SearchableSelect';
import { DatePicker } from '../../components/DatePicker';
import { CashAccountSelect } from '../accounting/CashAccountSelect';
import { fetchStudentLedger, recordBillPayment } from './api';
import { fetchStudents } from '../students/api';
import { PAYMENT_METHOD_LABELS } from './paymentMethods';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';
import { describeNotifications } from './notifications';
import { formatDate } from '../../lib/formatDate';
import { formatGHS } from '../../lib/formatCurrency';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const emptyPaymentForm = {
  amount: '',
  method: 'CASH',
  paidDate: new Date().toISOString().slice(0, 10),
  reference: '',
  notes: '',
  cashAccountId: '',
};

function calculateAge(dateOfBirth) {
  if (!dateOfBirth) return null;
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const hasHadBirthdayThisYear = now.getMonth() > dob.getMonth()
    || (now.getMonth() === dob.getMonth() && now.getDate() >= dob.getDate());
  if (!hasHadBirthdayThisYear) age -= 1;
  return age;
}

function classLabel(assignment) {
  if (!assignment?.Class) return 'No class assigned';
  return assignment.Class.Level ? `${assignment.Class.name} (${assignment.Class.Level.name})` : assignment.Class.name;
}

export function NewPaymentModal({ open, onClose, onRecorded }) {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [paymentForm, setPaymentForm] = useState(emptyPaymentForm);
  const [lastResult, setLastResult] = useState(null);
  const [previewPaymentId, setPreviewPaymentId] = useState(null);

  const { data: students = [] } = useQuery({ queryKey: ['students', 'ACTIVE'], queryFn: () => fetchStudents('ACTIVE') });

  const { data: ledger, isLoading: ledgerLoading } = useQuery({
    queryKey: ['student-ledger', selectedStudentId],
    queryFn: () => fetchStudentLedger(selectedStudentId),
    enabled: !!selectedStudentId,
  });

  const studentOptions = useMemo(
    () => students.map((s) => ({ value: s.id, label: `${s.fullName} (${s.studentNumber})` })),
    [students],
  );

  const selectedStudent = students.find((s) => s.id === selectedStudentId);

  const reset = () => {
    setSelectedStudentId('');
    setPaymentForm(emptyPaymentForm);
    setLastResult(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleDone = () => {
    onRecorded();
    handleClose();
  };

  const recordPaymentMutation = useMutation({
    mutationFn: (payload) => recordBillPayment(selectedStudentId, payload),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['student-ledger', selectedStudentId] });
      setLastResult(result);
      const notificationSummary = describeNotifications(result.notifications);
      toast.success(`Payment recorded — receipt ${result.payment.receiptNumber}.${notificationSummary ? ` ${notificationSummary}.` : ''}`);
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to record payment.'));
    },
  });

  const handleRecordPayment = (e) => {
    e.preventDefault();
    if (!selectedStudentId || !paymentForm.amount) return;
    const amountPesewas = Math.round(Number(paymentForm.amount) * 100);
    if (Number.isNaN(amountPesewas) || amountPesewas <= 0) return;

    recordPaymentMutation.mutate({
      amountPesewas,
      method: paymentForm.method,
      paidDate: paymentForm.paidDate,
      reference: paymentForm.reference || undefined,
      notes: paymentForm.notes || undefined,
      cashAccountId: paymentForm.cashAccountId,
    });
  };

  const balanceLabel = ledger && ledger.balancePesewas > 0
    ? 'Total amount owing'
    : ledger && ledger.balancePesewas < 0 ? 'Credit balance' : 'Balance';

  return (
    <>
      <Modal open={open} onClose={handleClose} title="New payment" wide tall>
        <div className="form-field new-payment-student-search">
          <label id="fee-payment-student-label">Student</label>
          <SearchableSelect
            options={studentOptions}
            value={selectedStudentId}
            onChange={(studentId) => { setSelectedStudentId(studentId); setPaymentForm(emptyPaymentForm); setLastResult(null); }}
            placeholder="Search by name or student number…"
            ariaLabelledBy="fee-payment-student-label"
            disabled={!!lastResult}
          />
        </div>

        {!selectedStudentId ? (
          <p className="cell-muted">Select a student to see their current bill and record a payment.</p>
        ) : ledgerLoading ? (
          <p>Loading student ledger…</p>
        ) : ledger && (
          <>
            {selectedStudent && (
              <div className="student-summary-card">
                <span className="avatar avatar-md">
                  {selectedStudent.photoUrl ? <img src={selectedStudent.photoUrl} alt="" /> : selectedStudent.fullName.charAt(0)}
                </span>
                <div className="student-summary-info">
                  <p className="student-summary-name">
                    {selectedStudent.fullName} <span className="cell-muted">({selectedStudent.studentNumber})</span>
                  </p>
                  <div className="student-summary-meta">
                    <span>{classLabel(selectedStudent.currentClassAssignment)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{calculateAge(selectedStudent.dateOfBirth) ?? '—'} yrs</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Last payment: {ledger.payments[0] ? formatDate(ledger.payments[0].paidDate) : 'None yet'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="ledger-section ledger-section-flush">
              <div className="ledger-balance">
                <span>{balanceLabel}</span>
                <span className="ledger-balance-amount">{formatGHS(Math.abs(ledger.balancePesewas))}</span>
              </div>

              {ledger.bills.length === 0 && ledger.payments.length === 0 ? (
                <p className="cell-muted">No confirmed bills or payments yet.</p>
              ) : (
                <div className="ledger-list">
                  {ledger.bills.map((bill) => (
                    <div key={bill.id} className="ledger-row">
                      <span>{bill.Term?.name} fees</span>
                      <span className="cell-muted">{formatDate(bill.confirmedAt)}</span>
                      <span className="ledger-row-debit">{formatGHS(bill.totalPesewas)}</span>
                    </div>
                  ))}
                  {ledger.payments.map((payment) => (
                    <div key={payment.id} className="ledger-row">
                      <span>Payment · {PAYMENT_METHOD_LABELS[payment.method]}{payment.receiptNumber ? ` (${payment.receiptNumber})` : ''}</span>
                      <span className="cell-muted">{formatDate(payment.paidDate)}</span>
                      <span className="ledger-row-credit">-{formatGHS(payment.amountPesewas)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!lastResult && (
              <form className="modal-form modal-form-grid" onSubmit={handleRecordPayment}>
                <div className="form-field">
                  <label htmlFor="fee-payment-amount">Amount paid (GH₵)</label>
                  <input
                    id="fee-payment-amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                    disabled={recordPaymentMutation.isPending}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="fee-payment-method">Mode of payment</label>
                  <select
                    id="fee-payment-method"
                    value={paymentForm.method}
                    onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value })}
                    disabled={recordPaymentMutation.isPending}
                  >
                    {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="fee-payment-cash-account">Cash/bank account</label>
                  <CashAccountSelect
                    id="fee-payment-cash-account"
                    value={paymentForm.cashAccountId}
                    onChange={(cashAccountId) => setPaymentForm({ ...paymentForm, cashAccountId })}
                    disabled={recordPaymentMutation.isPending}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="fee-payment-date">Date of payment</label>
                  <DatePicker
                    id="fee-payment-date"
                    value={paymentForm.paidDate}
                    onChange={(e) => setPaymentForm({ ...paymentForm, paidDate: e.target.value })}
                    disabled={recordPaymentMutation.isPending}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="fee-payment-reference">Reference (optional)</label>
                  <input
                    id="fee-payment-reference"
                    value={paymentForm.reference}
                    onChange={(e) => setPaymentForm({ ...paymentForm, reference: e.target.value })}
                    disabled={recordPaymentMutation.isPending}
                  />
                </div>
                <div className="form-field form-field-span-2">
                  <label htmlFor="fee-payment-notes">Notes (optional)</label>
                  <input
                    id="fee-payment-notes"
                    value={paymentForm.notes}
                    onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                    disabled={recordPaymentMutation.isPending}
                  />
                </div>
                <div className="modal-actions">
                  <button type="submit" disabled={recordPaymentMutation.isPending || !paymentForm.amount || !paymentForm.cashAccountId}>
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
        <ReceiptPreviewModal
          paymentId={previewPaymentId}
          receiptNumber={lastResult?.payment.receiptNumber}
          onClose={() => setPreviewPaymentId(null)}
        />
      )}
    </>
  );
}
