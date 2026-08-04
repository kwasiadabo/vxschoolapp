import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchStudents, createParentLogin, resetParentLoginPassword, setStudentDiscount } from './api';
import { fetchStudentLedger } from '../financials/api';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';
import { calculateAge, formatAge, formatDate, getNextBirthday } from '../../lib/formatDate';
import { formatGHS } from '../../lib/formatCurrency';
import { Modal } from '../../components/Modal';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const STATUS_LABELS = {
  ACTIVE: 'Active',
  TRANSFERRED: 'Transferred',
  WITHDRAWN: 'Withdrawn',
  GRADUATED: 'Graduated',
};

const ADMISSION_STAGE_LABELS = {
  ENROLLED: 'Enrolled',
  CLASS_ASSIGNED: 'Admitted',
  ADMITTED: 'Fully admitted',
};

function classLabel(assignment) {
  if (!assignment?.Class) return '—';
  return assignment.Class.Level ? `${assignment.Class.name} (${assignment.Class.Level.name})` : assignment.Class.name;
}

function formatNextBirthday(nextBirthday) {
  if (!nextBirthday) return '—';
  const { date, daysUntil } = nextBirthday;
  if (daysUntil === 0) return `${formatDate(date)} · Today!`;
  return `${formatDate(date)} · in ${daysUntil} day${daysUntil === 1 ? '' : 's'}`;
}

function discountLabel(student) {
  if (!student.individualDiscountType) return null;
  const amount = student.individualDiscountType === 'PERCENT'
    ? `${Number(student.individualDiscountPercent)}% off`
    : `${formatGHS(student.individualDiscountFlatPesewas)} off`;
  return student.individualDiscountReason ? `${amount} term fees — ${student.individualDiscountReason}` : `${amount} term fees`;
}

const emptyDiscountForm = { type: 'PERCENT', value: '', reason: '' };

function BalanceSection({ studentId }) {
  const { data: ledger, isLoading } = useQuery({
    queryKey: ['student-ledger', studentId],
    queryFn: () => fetchStudentLedger(studentId),
    enabled: !!studentId,
  });

  if (isLoading) return <p>Loading balance…</p>;
  if (!ledger) return null;

  const balanceLabel = ledger.balancePesewas > 0 ? 'Balance owed' : ledger.balancePesewas < 0 ? 'Credit balance' : 'Balance';

  return (
    <div className="ledger-section">
      <div className="ledger-balance">
        <span>{balanceLabel}</span>
        <span className="ledger-balance-amount">{formatGHS(Math.abs(ledger.balancePesewas))}</span>
      </div>
    </div>
  );
}

export function StudentProfilePage() {
  const { studentId } = useParams();
  const { hasRole } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const canManageParentLogins = hasRole('SCHOOL_ADMIN', 'HEAD_TEACHER');
  const canManageDiscounts = hasRole('SCHOOL_ADMIN');

  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  const [discountForm, setDiscountForm] = useState(emptyDiscountForm);

  const { data: students = [], isLoading } = useQuery({
    queryKey: ['students'],
    queryFn: () => fetchStudents(),
  });

  const student = students.find((s) => s.id === studentId);

  const parentLoginMutation = useMutation({
    mutationFn: ({ relationship }) => createParentLogin(studentId, relationship),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      toast.success(`Parent login created for ${result.email}. Temporary password: "${result.defaultPassword}" — they'll be asked to change it at first login.`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to create parent login.')),
  });

  const resetParentPasswordMutation = useMutation({
    mutationFn: ({ relationship }) => resetParentLoginPassword(studentId, relationship),
    onSuccess: (result) => {
      toast.success(`Password reset. Temporary password: "${result.defaultPassword}" — they'll be asked to change it at first login.`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to reset parent password.')),
  });

  const openDiscountModal = () => {
    setDiscountForm(student.individualDiscountType ? {
      type: student.individualDiscountType,
      value: student.individualDiscountType === 'PERCENT'
        ? String(student.individualDiscountPercent)
        : String(student.individualDiscountFlatPesewas / 100),
      reason: student.individualDiscountReason || '',
    } : emptyDiscountForm);
    setDiscountModalOpen(true);
  };

  const discountMutation = useMutation({
    mutationFn: ({ payload }) => setStudentDiscount(studentId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      setDiscountModalOpen(false);
      toast.success('Discount saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save discount.')),
  });

  const handleSaveDiscount = (e) => {
    e.preventDefault();
    const payload = discountForm.type === 'PERCENT'
      ? { discountType: 'PERCENT', discountPercent: Number(discountForm.value), discountReason: discountForm.reason }
      : { discountType: 'FLAT', discountFlatPesewas: Math.round(Number(discountForm.value) * 100), discountReason: discountForm.reason };
    discountMutation.mutate({ payload });
  };

  const handleRemoveDiscount = () => {
    discountMutation.mutate({ payload: { discountType: null } });
  };

  if (isLoading) return <p>Loading…</p>;
  if (!student) return <p className="cell-muted">This student could not be found.</p>;

  return (
    <div>
      <Link to="/admin/students/directory" className="back-link">← Back to Directory</Link>

      <div className="student-profile">
        <span className="avatar avatar-lg student-profile-photo">
          {student.photoUrl ? <img src={student.photoUrl} alt="" /> : student.fullName.charAt(0)}
        </span>
        <h3>{student.fullName}</h3>
        <div className="student-profile-badges">
          <span className={`badge badge-stage-${student.admissionStage.toLowerCase()}`}>
            {ADMISSION_STAGE_LABELS[student.admissionStage]}
          </span>
          <span className={`badge badge-status-${student.status.toLowerCase()}`}>
            {STATUS_LABELS[student.status]}
          </span>
        </div>

        <Link to={`/admin/students/directory/${student.id}/history`} className="button-link">
          View full history →
        </Link>

        <dl className="student-profile-details">
          <dt>Student #</dt>
          <dd>{student.studentNumber}</dd>
          <dt>Gender</dt>
          <dd>{student.gender === 'MALE' ? 'Male' : 'Female'}</dd>
          <dt>Date of birth</dt>
          <dd>{formatDate(student.dateOfBirth)}</dd>
          <dt>Age</dt>
          <dd>{formatAge(calculateAge(student.dateOfBirth)) || '—'}</dd>
          <dt>Next birthday</dt>
          <dd>{formatNextBirthday(getNextBirthday(student.dateOfBirth))}</dd>
          <dt>Current class</dt>
          <dd>{classLabel(student.currentClassAssignment)}</dd>
          <dt>Admission date</dt>
          <dd>{formatDate(student.admissionDate)}</dd>
          <dt>Admission fee</dt>
          <dd>
            {student.admissionPayment
              ? `${formatGHS(student.admissionPayment.amountPesewas)} · ${PAYMENT_METHOD_LABELS[student.admissionPayment.method]} · ${formatDate(student.admissionPayment.paidDate)}`
              : 'Not yet paid'}
          </dd>
          {student.allergies && (
            <>
              <dt>Allergies</dt>
              <dd>{student.allergies}</dd>
            </>
          )}
          {student.address && (
            <>
              <dt>Address</dt>
              <dd>{student.address}</dd>
            </>
          )}
          {student.father && (
            <>
              <dt>Father</dt>
              <dd>
                {student.father.fullName} · {student.father.phone}
                {student.father.childrenCount > 1 && (
                  <span className="cell-muted"> ({student.father.childrenCount} children enrolled)</span>
                )}
                {canManageParentLogins && (
                  <>
                    {' · '}
                    {student.father.hasLogin ? (
                      <button
                        type="button"
                        className="button-link"
                        onClick={() => resetParentPasswordMutation.mutate({ relationship: 'FATHER' })}
                        disabled={resetParentPasswordMutation.isPending}
                      >
                        Reset login password
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="button-link"
                        onClick={() => parentLoginMutation.mutate({ relationship: 'FATHER' })}
                        disabled={parentLoginMutation.isPending || !student.father.email}
                        title={!student.father.email ? 'Add an email for this parent first' : undefined}
                      >
                        Create parent login
                      </button>
                    )}
                  </>
                )}
              </dd>
            </>
          )}
          {student.mother && (
            <>
              <dt>Mother</dt>
              <dd>
                {student.mother.fullName} · {student.mother.phone}
                {student.mother.childrenCount > 1 && (
                  <span className="cell-muted"> ({student.mother.childrenCount} children enrolled)</span>
                )}
                {canManageParentLogins && (
                  <>
                    {' · '}
                    {student.mother.hasLogin ? (
                      <button
                        type="button"
                        className="button-link"
                        onClick={() => resetParentPasswordMutation.mutate({ relationship: 'MOTHER' })}
                        disabled={resetParentPasswordMutation.isPending}
                      >
                        Reset login password
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="button-link"
                        onClick={() => parentLoginMutation.mutate({ relationship: 'MOTHER' })}
                        disabled={parentLoginMutation.isPending || !student.mother.email}
                        title={!student.mother.email ? 'Add an email for this parent first' : undefined}
                      >
                        Create parent login
                      </button>
                    )}
                  </>
                )}
              </dd>
            </>
          )}
          <dt>Emergency contact</dt>
          <dd>
            {student.emergencyContactName} · {student.emergencyContactPhone}
            {student.emergencyContactRelationship && ` (${student.emergencyContactRelationship})`}
          </dd>
          {canManageDiscounts && (
            <>
              <dt>Billing discount</dt>
              <dd>
                {discountLabel(student) || 'None'}
                {' · '}
                <button type="button" className="button-link" onClick={openDiscountModal}>
                  {student.individualDiscountType ? 'Edit' : 'Add discount'}
                </button>
                {student.individualDiscountType && (
                  <>
                    {' · '}
                    <button
                      type="button"
                      className="button-link"
                      onClick={handleRemoveDiscount}
                      disabled={discountMutation.isPending}
                    >
                      Remove
                    </button>
                  </>
                )}
              </dd>
            </>
          )}
          {student.status !== 'ACTIVE' && (
            <>
              <dt>Status date</dt>
              <dd>{student.statusDate ? formatDate(student.statusDate) : '—'}</dd>
              {student.statusNote && (
                <>
                  <dt>Status note</dt>
                  <dd>{student.statusNote}</dd>
                </>
              )}
            </>
          )}
        </dl>

        <BalanceSection studentId={student.id} />
      </div>

      <Modal
        open={discountModalOpen}
        onClose={() => setDiscountModalOpen(false)}
        title="Billing discount"
      >
        <form className="modal-form" onSubmit={handleSaveDiscount}>
          <p className="dashboard-subhead">
            Applies to this student&apos;s term fees every time bills are generated, until removed. Overrides the
            sibling discount for this student — only one of the two ever applies. Set it as a percentage or a
            fixed amount, whichever fits the reason for the discount.
          </p>
          <div className="form-field">
            <label htmlFor="discount-type">Type</label>
            <select
              id="discount-type"
              value={discountForm.type}
              onChange={(e) => setDiscountForm((prev) => ({ ...prev, type: e.target.value }))}
              disabled={discountMutation.isPending}
            >
              <option value="PERCENT">Percentage off</option>
              <option value="FLAT">Flat amount off (GHS)</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="discount-value">{discountForm.type === 'PERCENT' ? 'Percent (%)' : 'Amount (GHS)'}</label>
            <input
              id="discount-value"
              type="number"
              min="0"
              max={discountForm.type === 'PERCENT' ? '100' : undefined}
              step="0.01"
              value={discountForm.value}
              onChange={(e) => setDiscountForm((prev) => ({ ...prev, value: e.target.value }))}
              disabled={discountMutation.isPending}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="discount-reason">Reason</label>
            <input
              id="discount-reason"
              placeholder="e.g. Staff child, Hardship case"
              value={discountForm.reason}
              onChange={(e) => setDiscountForm((prev) => ({ ...prev, reason: e.target.value }))}
              disabled={discountMutation.isPending}
            />
          </div>
          <div className="modal-actions">
            <button type="button" onClick={() => setDiscountModalOpen(false)} disabled={discountMutation.isPending}>
              Cancel
            </button>
            <button type="submit" disabled={discountMutation.isPending || !discountForm.value}>
              {discountMutation.isPending ? 'Saving…' : 'Save discount'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
