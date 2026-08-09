import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { createStudent, updateStudent, assignStudentToClass, recordAdmissionPayment, fetchStudents } from './api';
import { fetchAcademicYears, fetchClasses } from '../academic/api';
import { fetchFeeTypes, fetchFeeAmounts } from '../fees/api';
import { StudentForm, emptyStudentForm, studentFormFromRecord } from './StudentForm';
import { SearchableSelect } from '../../components/SearchableSelect';
import { CashAccountSelect } from '../accounting/CashAccountSelect';
import { formatGHS } from '../../lib/formatCurrency';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PlayCircleIcon, AdmissionFlowIcon, ChevronIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];

const STEPS = [
  { key: 'enroll', label: 'Enroll' },
  { key: 'assign', label: 'Assign class' },
  { key: 'pay', label: 'Pay admission fee' },
  { key: 'done', label: 'Done' },
];

const PAYMENT_METHODS = [
  { value: 'CASH', label: 'Cash' },
  { value: 'MOBILE_MONEY', label: 'Mobile money' },
  { value: 'BANK_TRANSFER', label: 'Bank transfer' },
  { value: 'OTHER', label: 'Other' },
];

const ADMISSION_STAGE_LABELS = {
  ENROLLED: 'Enrolled',
  CLASS_ASSIGNED: 'Admitted',
  ADMITTED: 'Fully admitted',
};

const emptyListFilters = { search: '', stage: 'all' };

// Where a resumed admission re-enters the wizard, based on how far it got
// last time — enrollment and class assignment are already persisted
// server-side, so resuming just means loading that student back into state.
const RESUME_STEP_BY_STAGE = {
  ENROLLED: 1,
  CLASS_ASSIGNED: 2,
};

const emptyPaymentForm = {
  classId: '', // tracks which class `items` was last built for, so re-entering this step without changing class doesn't clobber manual edits
  items: {}, // feeTypeId -> { checked, amount }
  method: 'CASH',
  paidDate: new Date().toISOString().slice(0, 10),
  reference: '',
  notes: '',
  cashAccountId: '',
};

// Admission fees have no term, so the only dimensions are level and
// (optionally) a class-specific override — prefer the override over the
// level's default when both exist for the current academic year.
function resolveStandardAmount(feeAmounts, levelId, classId, feeTypeId) {
  if (!levelId) return undefined;
  const candidates = feeAmounts.filter((fa) => fa.feeTypeId === feeTypeId && !fa.termId && fa.levelId === levelId);
  const classMatch = classId ? candidates.find((fa) => fa.classId === classId) : null;
  return (classMatch || candidates.find((fa) => !fa.classId))?.amountPesewas;
}

// Pre-checks + pre-fills each admission fee type that already has a standard
// amount for this level/class; fee types with no standard amount are left
// unchecked so the admin opts in only if they actually apply.
function buildPaymentItems(levelId, classId, admissionFeeTypes, feeAmounts) {
  const items = {};
  admissionFeeTypes.forEach((feeType) => {
    const amountPesewas = resolveStandardAmount(feeAmounts, levelId, classId, feeType.id);
    items[feeType.id] = {
      checked: amountPesewas !== undefined,
      amount: amountPesewas !== undefined ? (amountPesewas / 100).toString() : '',
    };
  });
  return items;
}

function Stepper({ stepIndex }) {
  return (
    <div className="wizard-stepper">
      {STEPS.map((step, i) => (
        <div key={step.key} className={`wizard-step${i === stepIndex ? ' active' : ''}${i < stepIndex ? ' done' : ''}`}>
          <span className="wizard-step-dot">{i < stepIndex ? '✓' : i + 1}</span>
          <span className="wizard-step-label">{step.label}</span>
          {i < STEPS.length - 1 && <span className="wizard-step-connector" />}
        </div>
      ))}
    </div>
  );
}

export function AdmissionPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();

  const [view, setView] = useState('landing'); // 'landing' | 'wizard'
  const [stepIndex, setStepIndex] = useState(0);
  const [student, setStudent] = useState(null);
  const [enrollForm, setEnrollForm] = useState(emptyStudentForm);
  const [paymentForm, setPaymentForm] = useState(emptyPaymentForm);
  const [assignedClassId, setAssignedClassId] = useState('');
  const [listFilters, setListFilters] = useState(emptyListFilters);

  const { data: students = EMPTY_ARRAY, isLoading: studentsLoading } = useQuery({
    queryKey: ['students'],
    queryFn: () => fetchStudents(),
  });

  const incompleteAdmissions = useMemo(
    () => students.filter((s) => s.status === 'ACTIVE' && s.admissionStage !== 'ADMITTED'),
    [students],
  );

  const filteredAdmissions = useMemo(() => {
    const query = listFilters.search.trim().toLowerCase();
    return incompleteAdmissions.filter((s) => {
      if (query) {
        const matchesName = s.fullName.toLowerCase().includes(query);
        const matchesAdmission = s.studentNumber.toLowerCase().includes(query);
        if (!matchesName && !matchesAdmission) return false;
      }
      if (listFilters.stage !== 'all' && s.admissionStage !== listFilters.stage) return false;
      return true;
    });
  }, [incompleteAdmissions, listFilters]);

  const hasActiveListFilters = listFilters.search || listFilters.stage !== 'all';

  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: () => fetchClasses(),
  });

  const { data: feeTypes = [] } = useQuery({
    queryKey: ['fee-types'],
    queryFn: fetchFeeTypes,
  });

  const { data: academicYears = [] } = useQuery({
    queryKey: ['academic-years'],
    queryFn: fetchAcademicYears,
  });
  const currentYear = academicYears.find((y) => y.isCurrent);

  const { data: feeAmounts = [] } = useQuery({
    queryKey: ['fee-amounts', currentYear?.id],
    queryFn: () => fetchFeeAmounts({ academicYearId: currentYear.id }),
    enabled: !!currentYear,
  });

  const classOptions = useMemo(() => classes.map((c) => ({ value: c.id, label: c.name })), [classes]);
  const selectedClass = classes.find((c) => c.id === assignedClassId);
  const admissionFeeTypes = useMemo(() => feeTypes.filter((ft) => ft.category === 'ADMISSION'), [feeTypes]);
  const paymentTotalPesewas = Object.values(paymentForm.items).reduce(
    (sum, item) => (item.checked && Number(item.amount) > 0 ? sum + Math.round(Number(item.amount) * 100) : sum),
    0,
  );

  const invalidateStudents = () => queryClient.invalidateQueries({ queryKey: ['students'] });

  const enrollMutation = useMutation({
    mutationFn: (form) => (student ? updateStudent(student.id, form) : createStudent(form)),
    onSuccess: (savedStudent) => {
      invalidateStudents();
      setStudent(savedStudent);
      toast.success(student ? 'Student details updated.' : 'Student enrolled. Continuing to class assignment.');
      setStepIndex(1);
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to enroll student.'));
    },
  });

  const assignMutation = useMutation({
    mutationFn: () => assignStudentToClass({ studentId: student.id, classId: assignedClassId }),
    onSuccess: () => {
      invalidateStudents();
      queryClient.invalidateQueries({ queryKey: ['student-class-assignments'] });
      setPaymentForm((prev) => {
        if (prev.classId === assignedClassId) return prev;
        const klass = classes.find((c) => c.id === assignedClassId);
        return {
          ...emptyPaymentForm,
          classId: assignedClassId,
          items: buildPaymentItems(klass?.levelId, assignedClassId, admissionFeeTypes, feeAmounts),
        };
      });
      toast.success('Class assigned. Continuing to admission fee.');
      setStepIndex(2);
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to assign class.'));
    },
  });

  const paymentMutation = useMutation({
    mutationFn: async () => {
      const checkedEntries = Object.entries(paymentForm.items).filter(
        ([, item]) => item.checked && Number(item.amount) > 0,
      );
      const items = checkedEntries.map(([feeTypeId, item]) => ({
        feeTypeId,
        amountPesewas: Math.round(Number(item.amount) * 100),
      }));

      await recordAdmissionPayment(student.id, {
        items,
        method: paymentForm.method,
        paidDate: paymentForm.paidDate,
        reference: paymentForm.reference || undefined,
        notes: paymentForm.notes || undefined,
        cashAccountId: paymentForm.cashAccountId,
      });
    },
    onSuccess: () => {
      invalidateStudents();
      toast.success('Admission fee recorded. Student admitted.');
      setStepIndex(3);
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to record admission fee payment.'));
    },
  });

  const handleStartNew = () => {
    setStudent(null);
    setEnrollForm(emptyStudentForm);
    setPaymentForm(emptyPaymentForm);
    setAssignedClassId('');
    setStepIndex(0);
    setView('wizard');
  };

  const handleResume = (selectedStudent) => {
    setStudent(selectedStudent);
    setEnrollForm(studentFormFromRecord(selectedStudent));
    const resumeClassId = selectedStudent.currentClassAssignment?.classId ?? '';
    const resumeLevelId = selectedStudent.currentClassAssignment?.Class?.levelId;
    setAssignedClassId(resumeClassId);
    setPaymentForm({
      ...emptyPaymentForm,
      classId: resumeClassId,
      items: resumeClassId ? buildPaymentItems(resumeLevelId, resumeClassId, admissionFeeTypes, feeAmounts) : {},
    });
    setStepIndex(RESUME_STEP_BY_STAGE[selectedStudent.admissionStage] ?? 0);
    setView('wizard');
  };

  // Awaits the refetch (rather than firing invalidation and moving on)
  // so the landing list — and a resume click right after — reflects the
  // student's latest admissionStage instead of a stale cached one.
  const backToList = async () => {
    await queryClient.invalidateQueries({ queryKey: ['students'] });
    setView('landing');
  };

  return (
    <div className="admission-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><AdmissionFlowIcon /></span>
        <div className="page-header-text">
          <div className="page-title-card">
            <h2 className="page-title-green">Admission</h2>
          </div>
          <p className="page-subhead">
            Enroll, assign a class, and collect the admission fee in one guided flow. The stepper above tracks where
            you are — you can leave and come back to an admission in progress without losing what&apos;s already
            been entered.
          </p>
        </div>
        <button
          type="button"
          className="page-header-toggle"
          onClick={() => setHeaderExpanded((v) => !v)}
          aria-expanded={headerExpanded}
          aria-label={headerExpanded ? 'Collapse header' : 'Expand header'}
        >
          <ChevronIcon open={headerExpanded} />
        </button>
      </div>

      {view === 'landing' && (
        <div className="wizard-panel">
          <div className="page-header-row">
            <h3>Admissions in progress</h3>
            <button type="button" onClick={handleStartNew}>Start new admission</button>
          </div>

          {studentsLoading ? (
            <p>Loading…</p>
          ) : incompleteAdmissions.length === 0 ? (
            <p className="cell-muted">No admissions in progress — start a new one above.</p>
          ) : (
            <>
              <div className="table-toolbar">
                <input
                  className="table-search"
                  placeholder="Search by name or student #"
                  value={listFilters.search}
                  onChange={(e) => setListFilters({ ...listFilters, search: e.target.value })}
                />
                <select
                  className="admission-stage-filter"
                  value={listFilters.stage}
                  onChange={(e) => setListFilters({ ...listFilters, stage: e.target.value })}
                >
                  <option value="all">All stages</option>
                  {Object.entries(ADMISSION_STAGE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                {hasActiveListFilters && (
                  <button type="button" onClick={() => setListFilters(emptyListFilters)}>Clear filters</button>
                )}
              </div>

              <div className="table-scroll">
                <table className="admission-list-table table-header-green">
                  <thead>
                    <tr><th>#</th><th></th><th>Student #</th><th>Name</th><th>Stage</th><th></th></tr>
                  </thead>
                  <tbody>
                    {filteredAdmissions.map((s, index) => (
                      <tr key={s.id}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>
                          <span className="avatar avatar-sm">
                            {s.photoUrl ? <img src={s.photoUrl} alt="" /> : s.firstName.charAt(0)}
                          </span>
                        </td>
                        <td className="cell-muted">{s.studentNumber}</td>
                        <td>{s.fullName}</td>
                        <td><span className={`badge badge-stage-${s.admissionStage.toLowerCase()}`}>{ADMISSION_STAGE_LABELS[s.admissionStage]}</span></td>
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-edit"
                              onClick={() => handleResume(s)}
                              aria-label={`Continue admission for ${s.fullName}`}
                              title="Continue"
                            >
                              <PlayCircleIcon />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredAdmissions.length === 0 && (
                      <tr>
                        <td colSpan={6} className="cell-muted">No admissions match this search.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {view === 'wizard' && <Stepper stepIndex={stepIndex} />}

      {view === 'wizard' && stepIndex === 0 && (
        <form
          className="modal-form modal-form-grid wizard-panel"
          onSubmit={(e) => {
            e.preventDefault();
            enrollMutation.mutate(enrollForm);
          }}
        >
          <StudentForm
            form={enrollForm}
            onChange={setEnrollForm}
            disabled={enrollMutation.isPending}
            existingPhotoUrl={student?.photoUrl}
          />
          <div className="modal-actions">
            <button type="button" onClick={backToList} disabled={enrollMutation.isPending}>Cancel</button>
            <button type="submit" disabled={enrollMutation.isPending}>
              {enrollMutation.isPending ? 'Saving…' : student ? 'Save & continue' : 'Enroll & continue'}
            </button>
          </div>
        </form>
      )}

      {view === 'wizard' && stepIndex === 1 && student && (
        <form
          className="modal-form wizard-panel"
          onSubmit={(e) => {
            e.preventDefault();
            assignMutation.mutate();
          }}
        >
          <p className="wizard-summary">
            Assigning <strong>{student.fullName}</strong> ({student.studentNumber}) to a class
            <button type="button" className="wizard-summary-exit" onClick={backToList}>Back to list</button>
          </p>

          <div className="form-field">
            <label id="assign-class-label">Class</label>
            <SearchableSelect
              options={classOptions}
              value={assignedClassId}
              onChange={setAssignedClassId}
              placeholder="Select class"
              disabled={assignMutation.isPending}
              ariaLabelledBy="assign-class-label"
            />
          </div>

          <div className="modal-actions">
            <button type="button" onClick={() => setStepIndex(0)} disabled={assignMutation.isPending}>Back</button>
            <button type="submit" disabled={assignMutation.isPending || !assignedClassId}>
              {assignMutation.isPending ? 'Assigning…' : 'Assign & continue'}
            </button>
          </div>
        </form>
      )}

      {view === 'wizard' && stepIndex === 2 && student && (
        <form
          className="modal-form wizard-panel"
          onSubmit={(e) => {
            e.preventDefault();
            paymentMutation.mutate();
          }}
        >
          <p className="wizard-summary wizard-summary-green">
            Collecting fees for <strong>{student.fullName}</strong> ({student.studentNumber}) — {selectedClass?.name}
            <button type="button" className="wizard-summary-exit" onClick={backToList}>Back to list</button>
          </p>

          <div className="form-field form-field-span-2">
            <label>Fees to collect</label>
            {admissionFeeTypes.length === 0 ? (
              <p className="form-field-hint">
                No "Admission" category fee items are configured under Setup → Fee Item yet.
              </p>
            ) : (
              <div className="fee-item-list">
                {admissionFeeTypes.map((feeType) => {
                  const item = paymentForm.items[feeType.id] || { checked: false, amount: '' };
                  const setItem = (patch) => setPaymentForm((prev) => ({
                    ...prev,
                    items: { ...prev.items, [feeType.id]: { ...item, ...patch } },
                  }));
                  const standardAmount = resolveStandardAmount(feeAmounts, selectedClass?.levelId, selectedClass?.id, feeType.id);

                  return (
                    <div key={feeType.id} className="fee-item-row">
                      <label className="form-field-inline-label fee-item-checkbox">
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={(e) => setItem({ checked: e.target.checked })}
                          disabled={paymentMutation.isPending || !standardAmount}
                        />
                        {feeType.name}
                      </label>
                      <span className="fee-item-amount">{standardAmount ? formatGHS(standardAmount) : '—'}</span>
                    </div>
                  );
                })}
                <div className="fee-item-total">
                  <span>Total</span>
                  <span className="wizard-total">{formatGHS(paymentTotalPesewas)}</span>
                </div>
              </div>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="payment-method">Payment method</label>
            <select
              id="payment-method"
              value={paymentForm.method}
              onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value })}
              disabled={paymentMutation.isPending}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="payment-cash-account">Cash/bank account</label>
            <CashAccountSelect
              id="payment-cash-account"
              value={paymentForm.cashAccountId}
              onChange={(cashAccountId) => setPaymentForm({ ...paymentForm, cashAccountId })}
              disabled={paymentMutation.isPending}
            />
          </div>

          <div className="form-field">
            <label htmlFor="payment-date">Date paid</label>
            <DatePicker
              id="payment-date"
              value={paymentForm.paidDate}
              onChange={(e) => setPaymentForm({ ...paymentForm, paidDate: e.target.value })}
              disabled={paymentMutation.isPending}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="payment-reference">Reference (optional)</label>
            <input
              id="payment-reference"
              placeholder="e.g. Mobile money transaction ID, receipt #"
              value={paymentForm.reference}
              onChange={(e) => setPaymentForm({ ...paymentForm, reference: e.target.value })}
              disabled={paymentMutation.isPending}
            />
          </div>

          <div className="form-field">
            <label htmlFor="payment-notes">Notes (optional)</label>
            <input
              id="payment-notes"
              value={paymentForm.notes}
              onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
              disabled={paymentMutation.isPending}
            />
          </div>

          <div className="modal-actions">
            <button type="button" onClick={() => setStepIndex(1)} disabled={paymentMutation.isPending}>Back</button>
            <button type="submit" disabled={paymentMutation.isPending || paymentTotalPesewas <= 0 || !paymentForm.cashAccountId}>
              {paymentMutation.isPending ? 'Recording…' : 'Record payment & finish'}
            </button>
          </div>
        </form>
      )}

      {view === 'wizard' && stepIndex === 3 && student && (
        <div className="wizard-panel wizard-done">
          <span className="avatar avatar-xl">
            {student.photoUrl ? <img src={student.photoUrl} alt="" /> : student.firstName.charAt(0)}
          </span>
          <h3>{student.fullName} is admitted</h3>
          <p className="cell-muted">Student #{student.studentNumber}</p>
          <div className="modal-actions wizard-done-actions">
            <Link to="/admin/students/directory" className="button-link">View in Directory</Link>
            <button type="button" className="button-link" onClick={backToList}>Back to admissions list</button>
            <button type="button" onClick={handleStartNew}>Admit another student</button>
          </div>
        </div>
      )}
    </div>
  );
}
