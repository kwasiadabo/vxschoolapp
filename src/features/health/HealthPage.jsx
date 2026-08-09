import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchSickBayVisits, createSickBayVisit, updateSickBayVisit, deleteSickBayVisit,
  fetchMedicationLogs, createMedicationLog, updateMedicationLog, deleteMedicationLog,
  fetchImmunizations, createImmunization, updateImmunization, deleteImmunization,
} from './api';
import { OUTCOME_LABELS, OUTCOMES, VACCINE_LABELS, VACCINES } from './constants';
import { fetchStudents } from '../students/api';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { Modal } from '../../components/Modal';
import { SearchableSelect } from '../../components/SearchableSelect';
import { DatePicker } from '../../components/DatePicker';
import { PencilIcon, TrashIcon, HealthIcon, ChevronIcon } from '../../app/AppLayout';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { useAuth } from '../../store/AuthContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];
const nowLocal = () => new Date().toISOString().slice(0, 16);
const today = () => new Date().toISOString().slice(0, 10);

function StudentFilterSelect({ students, value, onChange }) {
  return (
    <div className="wide-select">
      <SearchableSelect
        options={[{ value: '', label: 'All students' }, ...students.map((s) => ({ value: s.id, label: `${s.fullName} (${s.studentNumber})` }))]}
        value={value}
        onChange={onChange}
        placeholder="All students"
      />
    </div>
  );
}

// ---- Sick bay ----

const emptySickBayForm = {
  studentId: '', visitedAt: nowLocal(), reason: '', treatmentGiven: '', outcome: 'RETURNED_TO_CLASS', notes: '',
};

function SickBayTab({ students, canRecord }) {
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [studentFilter, setStudentFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptySickBayForm);

  const params = studentFilter ? { studentId: studentFilter } : {};
  const { data: visits = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['sick-bay-visits', params],
    queryFn: () => fetchSickBayVisits(params),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['sick-bay-visits'] });
  const closeModal = () => { setModalOpen(false); setEditingId(null); };

  const createMutation = useMutation({
    mutationFn: createSickBayVisit,
    onSuccess: () => { invalidate(); closeModal(); toast.success('Sick bay visit recorded.'); },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to record visit.')),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => updateSickBayVisit(id, payload),
    onSuccess: () => { invalidate(); closeModal(); toast.success('Visit updated.'); },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update visit.')),
  });
  const deleteMutation = useMutation({
    mutationFn: deleteSickBayVisit,
    onSuccess: () => { invalidate(); toast.success('Visit deleted.'); },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to delete visit.')),
  });

  const openCreate = () => { setForm(emptySickBayForm); setEditingId(null); setModalOpen(true); };
  const openEdit = (visit) => {
    setEditingId(visit.id);
    setForm({
      studentId: visit.studentId,
      visitedAt: visit.visitedAt.slice(0, 16),
      reason: visit.reason,
      treatmentGiven: visit.treatmentGiven || '',
      outcome: visit.outcome,
      notes: visit.notes || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editingId) updateMutation.mutate({ id: editingId, payload: form });
    else createMutation.mutate(form);
  };

  const handleDelete = async (visit) => {
    const ok = await confirm({
      title: 'Delete this visit?', message: 'Delete this sick bay visit record? This can\'t be undone.', confirmLabel: 'Delete', tone: 'danger',
    });
    if (ok) deleteMutation.mutate(visit.id);
  };

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <div>
      <PageCard>
        <PageCard.Header>
          <div className="table-toolbar">
            <StudentFilterSelect students={students} value={studentFilter} onChange={setStudentFilter} />
            {canRecord && <button type="button" onClick={openCreate}>Record visit</button>}
          </div>
        </PageCard.Header>

        <PageCard.Body flush>
          {isLoading ? <p style={{ padding: '24px' }}>Loading…</p> : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>#</th><th>Date/time</th><th>Student</th><th>Reason</th><th>Treatment</th><th>Outcome</th><th>Recorded by</th><th></th></tr>
                </thead>
                <tbody>
                  {visits.map((v, index) => (
                    <tr key={v.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td className="cell-muted">{formatDateTime(v.visitedAt)}</td>
                      <td>{v.Student?.fullName}</td>
                      <td>{v.reason}</td>
                      <td className="cell-muted">{v.treatmentGiven || '—'}</td>
                      <td><span className="fee-grid-category-badge">{OUTCOME_LABELS[v.outcome]}</span></td>
                      <td className="cell-muted">{v.recordedBy?.fullName || v.recordedBy?.email || '—'}</td>
                      <td>
                        {canRecord && (
                          <div className="row-actions">
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-edit"
                              onClick={() => openEdit(v)}
                              aria-label={`Edit ${v.Student?.fullName}'s sick bay visit`}
                              title="Edit"
                            >
                              <PencilIcon />
                            </button>
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-delete"
                              onClick={() => handleDelete(v)}
                              aria-label={`Delete ${v.Student?.fullName}'s sick bay visit`}
                              title="Delete"
                            >
                              <TrashIcon />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {visits.length === 0 && <tr><td colSpan={8} className="cell-muted">No sick bay visits recorded.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <Modal open={modalOpen} onClose={closeModal} title={editingId ? 'Edit visit' : 'Record sick bay visit'} xwide>
        <form className="modal-form modal-form-grid modal-form-grid-3" onSubmit={handleSubmit}>
          {!editingId && (
            <div className="form-field wide-select form-field-span-2">
              <label id="sb-student-label">Student</label>
              <SearchableSelect
                options={students.map((s) => ({ value: s.id, label: `${s.fullName} (${s.studentNumber})` }))}
                value={form.studentId}
                onChange={(v) => setForm((prev) => ({ ...prev, studentId: v }))}
                placeholder="Select student"
                disabled={saving}
                ariaLabelledBy="sb-student-label"
              />
            </div>
          )}
          <div className="form-field">
            <label htmlFor="sb-visited-at">Date/time</label>
            <input id="sb-visited-at" type="datetime-local" value={form.visitedAt} onChange={(e) => setForm((p) => ({ ...p, visitedAt: e.target.value }))} disabled={saving} required />
          </div>
          <div className="form-field">
            <label htmlFor="sb-reason">Reason</label>
            <input id="sb-reason" value={form.reason} onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))} disabled={saving} required />
          </div>
          <div className="form-field">
            <label htmlFor="sb-treatment">Treatment given</label>
            <input id="sb-treatment" value={form.treatmentGiven} onChange={(e) => setForm((p) => ({ ...p, treatmentGiven: e.target.value }))} disabled={saving} />
          </div>
          <div className="form-field">
            <label htmlFor="sb-outcome">Outcome</label>
            <select id="sb-outcome" value={form.outcome} onChange={(e) => setForm((p) => ({ ...p, outcome: e.target.value }))} disabled={saving}>
              {OUTCOMES.map((o) => <option key={o} value={o}>{OUTCOME_LABELS[o]}</option>)}
            </select>
          </div>
          <div className="form-field form-field-span-2">
            <label htmlFor="sb-notes">Notes</label>
            <textarea id="sb-notes" rows={3} value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} disabled={saving} />
          </div>
          <div className="modal-actions">
            <button type="button" onClick={closeModal} disabled={saving}>Cancel</button>
            <button type="submit" disabled={saving || !form.reason.trim() || (!editingId && !form.studentId)}>
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Record visit'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ---- Medication ----

const emptyMedicationForm = {
  studentId: '', administeredAt: nowLocal(), medicationName: '', dosage: '', reason: '', notes: '',
};

function MedicationTab({ students, canRecord }) {
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [studentFilter, setStudentFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyMedicationForm);

  const params = studentFilter ? { studentId: studentFilter } : {};
  const { data: logs = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['medication-logs', params],
    queryFn: () => fetchMedicationLogs(params),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['medication-logs'] });
  const closeModal = () => { setModalOpen(false); setEditingId(null); };

  const createMutation = useMutation({
    mutationFn: createMedicationLog,
    onSuccess: () => { invalidate(); closeModal(); toast.success('Medication log recorded.'); },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to record medication log.')),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => updateMedicationLog(id, payload),
    onSuccess: () => { invalidate(); closeModal(); toast.success('Log updated.'); },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update log.')),
  });
  const deleteMutation = useMutation({
    mutationFn: deleteMedicationLog,
    onSuccess: () => { invalidate(); toast.success('Log deleted.'); },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to delete log.')),
  });

  const openCreate = () => { setForm(emptyMedicationForm); setEditingId(null); setModalOpen(true); };
  const openEdit = (log) => {
    setEditingId(log.id);
    setForm({
      studentId: log.studentId,
      administeredAt: log.administeredAt.slice(0, 16),
      medicationName: log.medicationName,
      dosage: log.dosage,
      reason: log.reason || '',
      notes: log.notes || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editingId) updateMutation.mutate({ id: editingId, payload: form });
    else createMutation.mutate(form);
  };

  const handleDelete = async (log) => {
    const ok = await confirm({
      title: 'Delete this log?', message: 'Delete this medication log entry? This can\'t be undone.', confirmLabel: 'Delete', tone: 'danger',
    });
    if (ok) deleteMutation.mutate(log.id);
  };

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <div>
      <PageCard>
        <PageCard.Header>
          <div className="table-toolbar">
            <StudentFilterSelect students={students} value={studentFilter} onChange={setStudentFilter} />
            {canRecord && <button type="button" onClick={openCreate}>Log medication</button>}
          </div>
        </PageCard.Header>

        <PageCard.Body flush>
          {isLoading ? <p style={{ padding: '24px' }}>Loading…</p> : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>#</th><th>Date/time</th><th>Student</th><th>Medication</th><th>Dosage</th><th>Reason</th><th>Given by</th><th></th></tr>
                </thead>
                <tbody>
                  {logs.map((log, index) => (
                    <tr key={log.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td className="cell-muted">{formatDateTime(log.administeredAt)}</td>
                      <td>{log.Student?.fullName}</td>
                      <td>{log.medicationName}</td>
                      <td>{log.dosage}</td>
                      <td className="cell-muted">{log.reason || '—'}</td>
                      <td className="cell-muted">{log.administeredBy?.fullName || log.administeredBy?.email || '—'}</td>
                      <td>
                        {canRecord && (
                          <div className="row-actions">
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-edit"
                              onClick={() => openEdit(log)}
                              aria-label={`Edit ${log.Student?.fullName}'s medication log`}
                              title="Edit"
                            >
                              <PencilIcon />
                            </button>
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-delete"
                              onClick={() => handleDelete(log)}
                              aria-label={`Delete ${log.Student?.fullName}'s medication log`}
                              title="Delete"
                            >
                              <TrashIcon />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {logs.length === 0 && <tr><td colSpan={8} className="cell-muted">No medication logs recorded.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <Modal open={modalOpen} onClose={closeModal} title={editingId ? 'Edit medication log' : 'Log medication given'} xwide>
        <form className="modal-form modal-form-grid modal-form-grid-3" onSubmit={handleSubmit}>
          {!editingId && (
            <div className="form-field wide-select form-field-span-2">
              <label id="med-student-label">Student</label>
              <SearchableSelect
                options={students.map((s) => ({ value: s.id, label: `${s.fullName} (${s.studentNumber})` }))}
                value={form.studentId}
                onChange={(v) => setForm((prev) => ({ ...prev, studentId: v }))}
                placeholder="Select student"
                disabled={saving}
                ariaLabelledBy="med-student-label"
              />
            </div>
          )}
          <div className="form-field">
            <label htmlFor="med-administered-at">Date/time</label>
            <input id="med-administered-at" type="datetime-local" value={form.administeredAt} onChange={(e) => setForm((p) => ({ ...p, administeredAt: e.target.value }))} disabled={saving} required />
          </div>
          <div className="form-field">
            <label htmlFor="med-name">Medication</label>
            <input id="med-name" value={form.medicationName} onChange={(e) => setForm((p) => ({ ...p, medicationName: e.target.value }))} disabled={saving} required />
          </div>
          <div className="form-field">
            <label htmlFor="med-dosage">Dosage</label>
            <input id="med-dosage" placeholder="e.g. 5ml, 2 puffs" value={form.dosage} onChange={(e) => setForm((p) => ({ ...p, dosage: e.target.value }))} disabled={saving} required />
          </div>
          <div className="form-field">
            <label htmlFor="med-reason">Reason</label>
            <input id="med-reason" placeholder="e.g. Asthma, prescribed by Dr. X" value={form.reason} onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))} disabled={saving} />
          </div>
          <div className="form-field form-field-span-2">
            <label htmlFor="med-notes">Notes</label>
            <textarea id="med-notes" rows={3} value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} disabled={saving} />
          </div>
          <div className="modal-actions">
            <button type="button" onClick={closeModal} disabled={saving}>Cancel</button>
            <button type="submit" disabled={saving || !form.medicationName.trim() || !form.dosage.trim() || (!editingId && !form.studentId)}>
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Log medication'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ---- Immunization ----

const emptyImmunizationForm = {
  studentId: '', vaccine: '', otherVaccineName: '', doseNumber: '', administeredDate: today(), nextDueDate: '', notes: '',
};

function ImmunizationTab({ students, canRecord }) {
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [studentFilter, setStudentFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyImmunizationForm);

  const params = studentFilter ? { studentId: studentFilter } : {};
  const { data: records = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['immunizations', params],
    queryFn: () => fetchImmunizations(params),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['immunizations'] });
  const closeModal = () => { setModalOpen(false); setEditingId(null); };

  const createMutation = useMutation({
    mutationFn: createImmunization,
    onSuccess: () => { invalidate(); closeModal(); toast.success('Immunization recorded.'); },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to record immunization.')),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => updateImmunization(id, payload),
    onSuccess: () => { invalidate(); closeModal(); toast.success('Immunization updated.'); },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update immunization.')),
  });
  const deleteMutation = useMutation({
    mutationFn: deleteImmunization,
    onSuccess: () => { invalidate(); toast.success('Immunization deleted.'); },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to delete immunization.')),
  });

  const openCreate = () => { setForm(emptyImmunizationForm); setEditingId(null); setModalOpen(true); };
  const openEdit = (record) => {
    setEditingId(record.id);
    setForm({
      studentId: record.studentId,
      vaccine: record.vaccine,
      otherVaccineName: record.otherVaccineName || '',
      doseNumber: record.doseNumber || '',
      administeredDate: record.administeredDate,
      nextDueDate: record.nextDueDate || '',
      notes: record.notes || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editingId) updateMutation.mutate({ id: editingId, payload: form });
    else createMutation.mutate(form);
  };

  const handleDelete = async (record) => {
    const ok = await confirm({
      title: 'Delete this record?', message: 'Delete this immunization record? This can\'t be undone.', confirmLabel: 'Delete', tone: 'danger',
    });
    if (ok) deleteMutation.mutate(record.id);
  };

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <div>
      <PageCard>
        <PageCard.Header>
          <div className="table-toolbar">
            <StudentFilterSelect students={students} value={studentFilter} onChange={setStudentFilter} />
            {canRecord && <button type="button" onClick={openCreate}>Record immunization</button>}
          </div>
        </PageCard.Header>

        <PageCard.Body flush>
          {isLoading ? <p style={{ padding: '24px' }}>Loading…</p> : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>#</th><th>Date</th><th>Student</th><th>Vaccine</th><th>Dose</th><th>Next due</th><th></th></tr>
                </thead>
                <tbody>
                  {records.map((r, index) => (
                    <tr key={r.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td className="cell-muted">{formatDate(r.administeredDate)}</td>
                      <td>{r.Student?.fullName}</td>
                      <td>{r.vaccine === 'OTHER' ? r.otherVaccineName : VACCINE_LABELS[r.vaccine]}</td>
                      <td className="cell-muted">{r.doseNumber || '—'}</td>
                      <td className="cell-muted">{r.nextDueDate ? formatDate(r.nextDueDate) : '—'}</td>
                      <td>
                        {canRecord && (
                          <div className="row-actions">
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-edit"
                              onClick={() => openEdit(r)}
                              aria-label={`Edit ${r.Student?.fullName}'s immunization record`}
                              title="Edit"
                            >
                              <PencilIcon />
                            </button>
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-delete"
                              onClick={() => handleDelete(r)}
                              aria-label={`Delete ${r.Student?.fullName}'s immunization record`}
                              title="Delete"
                            >
                              <TrashIcon />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {records.length === 0 && <tr><td colSpan={7} className="cell-muted">No immunization records.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <Modal open={modalOpen} onClose={closeModal} title={editingId ? 'Edit immunization' : 'Record immunization'} xwide>
        <form className="modal-form modal-form-grid modal-form-grid-3" onSubmit={handleSubmit}>
          {!editingId && (
            <div className="form-field wide-select form-field-span-2">
              <label id="imm-student-label">Student</label>
              <SearchableSelect
                options={students.map((s) => ({ value: s.id, label: `${s.fullName} (${s.studentNumber})` }))}
                value={form.studentId}
                onChange={(v) => setForm((prev) => ({ ...prev, studentId: v }))}
                placeholder="Select student"
                disabled={saving}
                ariaLabelledBy="imm-student-label"
              />
            </div>
          )}
          <div className="form-field">
            <label htmlFor="imm-vaccine">Vaccine</label>
            <select id="imm-vaccine" value={form.vaccine} onChange={(e) => setForm((p) => ({ ...p, vaccine: e.target.value }))} disabled={saving} required>
              <option value="" disabled>Select vaccine</option>
              {VACCINES.map((v) => <option key={v} value={v}>{VACCINE_LABELS[v]}</option>)}
            </select>
          </div>
          {form.vaccine === 'OTHER' && (
            <div className="form-field">
              <label htmlFor="imm-other-name">Vaccine name</label>
              <input id="imm-other-name" value={form.otherVaccineName} onChange={(e) => setForm((p) => ({ ...p, otherVaccineName: e.target.value }))} disabled={saving} required />
            </div>
          )}
          <div className="form-field">
            <label htmlFor="imm-dose">Dose</label>
            <input id="imm-dose" placeholder="e.g. 1st dose, Booster" value={form.doseNumber} onChange={(e) => setForm((p) => ({ ...p, doseNumber: e.target.value }))} disabled={saving} />
          </div>
          <div className="form-field">
            <label htmlFor="imm-date">Date administered</label>
            <DatePicker id="imm-date" value={form.administeredDate} onChange={(e) => setForm((p) => ({ ...p, administeredDate: e.target.value }))} disabled={saving} required />
          </div>
          <div className="form-field">
            <label htmlFor="imm-next-due">Next due (optional)</label>
            <DatePicker id="imm-next-due" value={form.nextDueDate} onChange={(e) => setForm((p) => ({ ...p, nextDueDate: e.target.value }))} disabled={saving} />
          </div>
          <div className="form-field form-field-span-2">
            <label htmlFor="imm-notes">Notes</label>
            <textarea id="imm-notes" rows={3} value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} disabled={saving} />
          </div>
          <div className="modal-actions">
            <button type="button" onClick={closeModal} disabled={saving}>Cancel</button>
            <button
              type="submit"
              disabled={saving || !form.vaccine || (form.vaccine === 'OTHER' && !form.otherVaccineName.trim()) || (!editingId && !form.studentId)}
            >
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Record immunization'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

const TABS = [
  { key: 'SICK_BAY', label: 'Sick Bay' },
  { key: 'MEDICATION', label: 'Medication' },
  { key: 'IMMUNIZATION', label: 'Immunization' },
];

export function HealthPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { hasRole } = useAuth();
  const canRecord = hasRole('SCHOOL_ADMIN', 'ADMINISTRATOR');
  const [tab, setTab] = useState('SICK_BAY');
  const { data: students = EMPTY_ARRAY } = useQuery({ queryKey: ['students'], queryFn: () => fetchStudents() });

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><HealthIcon /></span>
        <div className="page-header-text">
          <h2>Health Management</h2>
          <p className="page-subhead">
            Sick bay visits, medication given at school, and immunization records for students. Switch between the
            three tabs below to record or review each one.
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

      <div className="table-toolbar">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`tab-button${tab === t.key ? ' active' : ''}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'SICK_BAY' && <SickBayTab students={students} canRecord={canRecord} />}
      {tab === 'MEDICATION' && <MedicationTab students={students} canRecord={canRecord} />}
      {tab === 'IMMUNIZATION' && <ImmunizationTab students={students} canRecord={canRecord} />}
    </div>
  );
}
