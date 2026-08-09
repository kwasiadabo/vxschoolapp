import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchStudents, createParentLogin, resetParentLoginPassword, setStudentDiscount, setStudentSelfDismissal,
} from './api';
import {
  fetchAuthorizedPickupPersons, createAuthorizedPickupPerson, updateAuthorizedPickupPerson,
} from '../gateLog/api';
import { fetchStudentLedger } from '../financials/api';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';
import { calculateAge, formatAge, formatDate, getNextBirthday } from '../../lib/formatDate';
import { formatGHS } from '../../lib/formatCurrency';
import { Modal } from '../../components/Modal';
import { PageCard } from '../../components/PageCard';
import { StudentIdCard } from './StudentIdCard';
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
const emptyPersonForm = { fullName: '', relationship: '', phone: '', notes: '' };

// Authorized pickup persons (beyond the two registered parents) and the
// self-dismissal toggle — both are the same kind of safeguarding sign-off
// ("who is allowed to take this child, or is an adult even required"), so
// they live together in one section rather than scattered across the page.
// Persons are visible to the same roles that manage parent logins;
// self-dismissal is stricter (SCHOOL_ADMIN only, see canManageSelfDismissal)
// since a wrong toggle here has physical-safety consequences, not just an
// access one.
function PickupDismissalSection({ student, canManagePersons, canManageSelfDismissal }) {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [personModalOpen, setPersonModalOpen] = useState(false);
  const [editingPersonId, setEditingPersonId] = useState(null);
  const [personForm, setPersonForm] = useState(emptyPersonForm);
  const [selfDismissalNote, setSelfDismissalNote] = useState(student.selfDismissalNote || '');

  const personsQueryKey = ['gate-log-authorized-persons', student.id];
  const { data: persons = [] } = useQuery({
    queryKey: personsQueryKey,
    queryFn: () => fetchAuthorizedPickupPersons(student.id),
  });

  const openAddPerson = () => {
    setEditingPersonId(null);
    setPersonForm(emptyPersonForm);
    setPersonModalOpen(true);
  };

  const openEditPerson = (person) => {
    setEditingPersonId(person.id);
    setPersonForm({
      fullName: person.fullName, relationship: person.relationship, phone: person.phone || '', notes: person.notes || '',
    });
    setPersonModalOpen(true);
  };

  const savePersonMutation = useMutation({
    mutationFn: () => (editingPersonId
      ? updateAuthorizedPickupPerson(editingPersonId, personForm)
      : createAuthorizedPickupPerson(student.id, personForm)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: personsQueryKey });
      setPersonModalOpen(false);
      toast.success('Authorized pickup person saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save this person.')),
  });

  const togglePersonStatusMutation = useMutation({
    mutationFn: (person) => updateAuthorizedPickupPerson(person.id, { status: person.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: personsQueryKey });
      toast.success('Updated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update this person.')),
  });

  const selfDismissalMutation = useMutation({
    mutationFn: (payload) => setStudentSelfDismissal(student.id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      toast.success('Self-dismissal setting saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save this setting.')),
  });

  const handleSavePerson = (e) => {
    e.preventDefault();
    savePersonMutation.mutate();
  };

  const handleToggleSelfDismissal = () => {
    selfDismissalMutation.mutate({
      selfDismissalAuthorized: !student.selfDismissalAuthorized,
      selfDismissalNote: selfDismissalNote.trim() || undefined,
    });
  };

  return (
    <div>
      {persons.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Relationship</th>
              <th>Phone</th>
              <th>Status</th>
              {canManagePersons && <th></th>}
            </tr>
          </thead>
          <tbody>
            {persons.map((person) => (
              <tr key={person.id}>
                <td>{person.fullName}</td>
                <td className="cell-muted">{person.relationship}</td>
                <td className="cell-muted">{person.phone || '—'}</td>
                <td>
                  <span className={`badge badge-status-${person.status.toLowerCase()}`}>
                    {person.status === 'ACTIVE' ? 'Active' : 'Inactive'}
                  </span>
                </td>
                {canManagePersons && (
                  <td>
                    <div className="row-actions">
                      <button type="button" onClick={() => openEditPerson(person)}>Edit</button>
                      <button type="button" onClick={() => togglePersonStatusMutation.mutate(person)} disabled={togglePersonStatusMutation.isPending}>
                        {person.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {persons.length === 0 && <p className="cell-muted">No additional authorized pickup persons on file.</p>}
      {canManagePersons && (
        <button type="button" className="button-link" onClick={openAddPerson}>Add person</button>
      )}

      <div style={{ marginTop: '1rem' }}>
        <label>
          <input
            type="checkbox"
            checked={student.selfDismissalAuthorized}
            onChange={handleToggleSelfDismissal}
            disabled={!canManageSelfDismissal || selfDismissalMutation.isPending}
          />
          {' '}This student is authorized to leave without an adult pickup
        </label>
        {student.selfDismissalAuthorized && canManageSelfDismissal && (
          <div className="form-field" style={{ marginTop: '0.5rem', maxWidth: 360 }}>
            <label htmlFor="self-dismissal-note">Note (optional)</label>
            <input
              id="self-dismissal-note"
              value={selfDismissalNote}
              onChange={(e) => setSelfDismissalNote(e.target.value)}
              onBlur={() => selfDismissalMutation.mutate({ selfDismissalAuthorized: true, selfDismissalNote: selfDismissalNote.trim() || undefined })}
              placeholder="e.g. Walks home from Grade 5"
              disabled={selfDismissalMutation.isPending}
            />
          </div>
        )}
        {student.selfDismissalAuthorized && student.selfDismissalSetBy && (
          <p className="self-dismissal-meta">
            Set by {student.selfDismissalSetBy.fullName}{student.selfDismissalSetAt ? ` on ${formatDate(student.selfDismissalSetAt)}` : ''}
          </p>
        )}
      </div>

      <Modal
        open={personModalOpen}
        onClose={() => setPersonModalOpen(false)}
        title={editingPersonId ? 'Edit authorized pickup person' : 'Add authorized pickup person'}
      >
        <form className="modal-form" onSubmit={handleSavePerson}>
          <div className="form-field">
            <label htmlFor="person-full-name">Full name</label>
            <input
              id="person-full-name"
              value={personForm.fullName}
              onChange={(e) => setPersonForm((prev) => ({ ...prev, fullName: e.target.value }))}
              disabled={savePersonMutation.isPending}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="person-relationship">Relationship</label>
            <input
              id="person-relationship"
              placeholder="e.g. Grandmother, Driver, Nanny"
              value={personForm.relationship}
              onChange={(e) => setPersonForm((prev) => ({ ...prev, relationship: e.target.value }))}
              disabled={savePersonMutation.isPending}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="person-phone">Phone (optional)</label>
            <input
              id="person-phone"
              value={personForm.phone}
              onChange={(e) => setPersonForm((prev) => ({ ...prev, phone: e.target.value }))}
              disabled={savePersonMutation.isPending}
            />
          </div>
          <div className="form-field">
            <label htmlFor="person-notes">Notes (optional)</label>
            <input
              id="person-notes"
              placeholder="e.g. Only picks up on Fridays"
              value={personForm.notes}
              onChange={(e) => setPersonForm((prev) => ({ ...prev, notes: e.target.value }))}
              disabled={savePersonMutation.isPending}
            />
          </div>
          <div className="modal-actions">
            <button type="button" onClick={() => setPersonModalOpen(false)} disabled={savePersonMutation.isPending}>Cancel</button>
            <button type="submit" disabled={savePersonMutation.isPending || !personForm.fullName.trim() || !personForm.relationship.trim()}>
              {savePersonMutation.isPending ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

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
    <div className="ledger-balance">
      <span>{balanceLabel}</span>
      <span className="ledger-balance-amount">{formatGHS(Math.abs(ledger.balancePesewas))}</span>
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
  const canManageAuthorizedPickups = hasRole('SCHOOL_ADMIN', 'HEAD_TEACHER');
  // Stricter than the persons list above — a wrong toggle here has
  // physical-safety consequences, not just an access one.
  const canManageSelfDismissal = hasRole('SCHOOL_ADMIN');

  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  const [discountForm, setDiscountForm] = useState(emptyDiscountForm);
  const [activeTab, setActiveTab] = useState('overview');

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

      <div className="student-profile-layout">
        <PageCard className="student-profile-card">
          <PageCard.Body>
            <div className="student-profile-identity">
              <h3>{student.fullName}</h3>
              <p className="cell-muted">Student # {student.studentNumber}</p>
              <div className="student-profile-badges">
                {student.status === 'ACTIVE' && (
                  <span className={`badge badge-stage-${student.admissionStage.toLowerCase()}`}>
                    {ADMISSION_STAGE_LABELS[student.admissionStage]}
                  </span>
                )}
                <span className={`badge badge-status-${student.status.toLowerCase()}`}>
                  {STATUS_LABELS[student.status]}
                </span>
              </div>
            </div>

            <div className="student-profile-id-card">
              <StudentIdCard student={student} />
            </div>

            <div className="student-profile-blocks">
              <div className="student-profile-block">
                <span className="student-profile-block-label">Current class</span>
                <span className="student-profile-block-value">{classLabel(student.currentClassAssignment)}</span>
              </div>
              <div className="student-profile-block">
                <span className="student-profile-block-label">Admission date</span>
                <span className="student-profile-block-value">{formatDate(student.admissionDate)}</span>
              </div>
              {student.address && (
                <div className="student-profile-block">
                  <span className="student-profile-block-label">Address</span>
                  <span className="student-profile-block-value">{student.address}</span>
                </div>
              )}
              <div className="student-profile-block">
                <span className="student-profile-block-label">Emergency contact</span>
                <span className="student-profile-block-value">
                  {student.emergencyContactName} · {student.emergencyContactPhone}
                  {student.emergencyContactRelationship && ` (${student.emergencyContactRelationship})`}
                </span>
              </div>
            </div>

            <Link to={`/admin/students/directory/${student.id}/history`} className="button-link student-profile-history-link">
              View full history →
            </Link>
          </PageCard.Body>
        </PageCard>

        <div className="student-profile-main">
          <div className="tabs">
            <button type="button" className={`tab-button${activeTab === 'overview' ? ' active' : ''}`} onClick={() => setActiveTab('overview')}>
              Overview
            </button>
            <button type="button" className={`tab-button${activeTab === 'balance' ? ' active' : ''}`} onClick={() => setActiveTab('balance')}>
              Balance
            </button>
            <button type="button" className={`tab-button${activeTab === 'pickup' ? ' active' : ''}`} onClick={() => setActiveTab('pickup')}>
              Pickup &amp; Dismissal
            </button>
          </div>

          <PageCard>
            <PageCard.Body>
              {activeTab === 'overview' && (
                <dl className="student-profile-details">
                  <dt>Gender</dt>
                  <dd>{student.gender === 'MALE' ? 'Male' : 'Female'}</dd>
                  <dt>Date of birth</dt>
                  <dd>{formatDate(student.dateOfBirth)}</dd>
                  <dt>Age</dt>
                  <dd>{formatAge(calculateAge(student.dateOfBirth)) || '—'}</dd>
                  <dt>Next birthday</dt>
                  <dd>{formatNextBirthday(getNextBirthday(student.dateOfBirth))}</dd>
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
              )}
              {activeTab === 'balance' && <BalanceSection studentId={student.id} />}
              {activeTab === 'pickup' && (
                <PickupDismissalSection
                  student={student}
                  canManagePersons={canManageAuthorizedPickups}
                  canManageSelfDismissal={canManageSelfDismissal}
                />
              )}
            </PageCard.Body>
          </PageCard>
        </div>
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
