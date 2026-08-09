import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  fetchLevies, createLevy, updateLevy, closeLevy, reopenLevy, deleteLevy, fetchLevy,
} from './api';
import { fetchAcademicYears, fetchLevels, fetchClasses } from '../academic/api';
import { fetchStudents } from '../students/api';
import { MultiSelect } from '../../components/MultiSelect';
import { SelectedList } from '../../components/SelectedList';
import { FREQUENCY_LABELS } from './frequencyLabels';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { EyeIcon, PencilIcon, CloseIcon, RepeatIcon, TrashIcon, LeviesIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];

const TARGET_TYPE_LABELS = { SCHOOL: 'Entire school', CLASS: 'Specific classes', STUDENT: 'Specific students' };

const emptyForm = {
  name: '',
  description: '',
  academicYearId: '',
  targetType: 'SCHOOL',
  amountPesewas: '',
  startDate: '',
  dueDate: '',
  frequency: 'ONE_TIME',
  studentIds: [],
};

export function LeviesPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [editingLevyId, setEditingLevyId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [classAmountsDraft, setClassAmountsDraft] = useState({});
  const [scopePanelOpen, setScopePanelOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [studentClassFilter, setStudentClassFilter] = useState('all');

  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: levels = EMPTY_ARRAY } = useQuery({ queryKey: ['levels'], queryFn: fetchLevels });
  const { data: classes = EMPTY_ARRAY } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });
  const { data: students = EMPTY_ARRAY } = useQuery({ queryKey: ['students', 'ACTIVE'], queryFn: () => fetchStudents('ACTIVE') });

  useEffect(() => {
    if (!form.academicYearId && academicYears.length > 0) {
      setForm((prev) => ({ ...prev, academicYearId: (academicYears.find((y) => y.isCurrent) || academicYears[0]).id }));
    }
  }, [academicYears, form.academicYearId]);

  const { data: levies = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['levies'],
    queryFn: () => fetchLevies(),
  });

  const filteredLevies = useMemo(() => {
    if (statusFilter === 'all') return levies;
    return levies.filter((l) => l.status === statusFilter);
  }, [levies, statusFilter]);

  const { data: editingLevyDetail } = useQuery({
    queryKey: ['levy', editingLevyId],
    queryFn: () => fetchLevy(editingLevyId),
    enabled: !!editingLevyId,
  });

  useEffect(() => {
    if (!editingLevyDetail) return;
    setForm({
      name: editingLevyDetail.name,
      description: editingLevyDetail.description || '',
      academicYearId: editingLevyDetail.academicYearId,
      targetType: editingLevyDetail.targetType,
      amountPesewas: (editingLevyDetail.amountPesewas / 100).toString(),
      startDate: editingLevyDetail.startDate || '',
      dueDate: editingLevyDetail.dueDate || '',
      frequency: editingLevyDetail.frequency || 'ONE_TIME',
      studentIds: editingLevyDetail.levyStudents.map((ls) => ls.studentId),
    });
    const draft = {};
    editingLevyDetail.classAmounts.forEach((ca) => {
      draft[ca.classId] = { checked: true, amount: ca.amountPesewas != null ? (ca.amountPesewas / 100).toString() : '' };
    });
    setClassAmountsDraft(draft);
    setScopePanelOpen(
      editingLevyDetail.targetType === 'CLASS'
      || editingLevyDetail.targetType === 'STUDENT'
      || editingLevyDetail.classAmounts.length > 0
      || editingLevyDetail.levyStudents.length > 0,
    );
  }, [editingLevyDetail]);

  const resetForm = () => {
    setEditingLevyId(null);
    setForm({ ...emptyForm, academicYearId: form.academicYearId });
    setClassAmountsDraft({});
    setScopePanelOpen(false);
    setStudentClassFilter('all');
  };

  const invalidateLevies = () => queryClient.invalidateQueries({ queryKey: ['levies'] });

  const buildClassAmountsPayload = () => {
    if (form.targetType === 'CLASS') {
      return Object.entries(classAmountsDraft)
        .filter(([, v]) => v.checked)
        .map(([classId, v]) => ({ classId, amountPesewas: v.amount ? Math.round(Number(v.amount) * 100) : null }));
    }
    return Object.entries(classAmountsDraft)
      .filter(([, v]) => v.amount)
      .map(([classId, v]) => ({ classId, amountPesewas: Math.round(Number(v.amount) * 100) }));
  };

  const createMutation = useMutation({
    mutationFn: createLevy,
    onSuccess: () => {
      invalidateLevies();
      resetForm();
      toast.success('Levy created.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to create levy.')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => updateLevy(id, payload),
    onSuccess: () => {
      invalidateLevies();
      resetForm();
      toast.success('Levy updated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update levy.')),
  });

  const closeMutation = useMutation({
    mutationFn: closeLevy,
    onSuccess: () => { invalidateLevies(); toast.success('Levy closed to new payments.'); },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to close levy.')),
  });

  const reopenMutation = useMutation({
    mutationFn: reopenLevy,
    onSuccess: () => { invalidateLevies(); toast.success('Levy reopened.'); },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to reopen levy.')),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteLevy,
    onSuccess: () => { invalidateLevies(); toast.success('Levy removed.'); },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to remove levy.')),
  });


  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.academicYearId || !form.amountPesewas) return;
    const amountPesewas = Math.round(Number(form.amountPesewas) * 100);
    if (Number.isNaN(amountPesewas) || amountPesewas <= 0) return;

    const classAmounts = buildClassAmountsPayload();
    if (form.targetType === 'CLASS' && classAmounts.length === 0) {
      toast.error('Select at least one class for a class-scoped levy.');
      return;
    }
    if (form.targetType === 'STUDENT' && form.studentIds.length === 0) {
      toast.error('Select at least one student for a student-scoped levy.');
      return;
    }
    if (form.frequency !== 'ONE_TIME' && !form.startDate) {
      toast.error("A start date is required for a recurring levy — it's when periods start counting.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      academicYearId: form.academicYearId,
      targetType: form.targetType,
      amountPesewas,
      startDate: form.startDate || undefined,
      dueDate: form.dueDate || undefined,
      frequency: form.frequency,
      classAmounts,
      students: form.targetType === 'STUDENT' ? form.studentIds.map((studentId) => ({ studentId })) : [],
    };

    if (editingLevyId) updateMutation.mutate({ id: editingLevyId, payload });
    else createMutation.mutate(payload);
  };

  const handleDelete = async (levy) => {
    const ok = await confirm({
      title: 'Delete this levy?',
      message: `Delete "${levy.name}"? This only works if no payments have been recorded against it yet.`,
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(levy.id);
  };

  const toggleClassChecked = (classId) => {
    setClassAmountsDraft((prev) => ({
      ...prev,
      [classId]: { checked: !prev[classId]?.checked, amount: prev[classId]?.amount || '' },
    }));
  };

  const setClassAmount = (classId, amount) => {
    setClassAmountsDraft((prev) => ({ ...prev, [classId]: { checked: prev[classId]?.checked || false, amount } }));
  };

  const studentOptions = students.map((s) => {
    const className = s.currentClassAssignment?.Class?.name;
    const levelName = s.currentClassAssignment?.Class?.Level?.name;
    const classLabel = className ? ` — ${[className, levelName].filter(Boolean).join(', ')}` : '';
    return {
      value: s.id,
      label: `${s.fullName} (${s.studentNumber})${classLabel}`,
      classId: s.currentClassAssignment?.Class?.id || null,
    };
  });
  // Narrowed to the chosen class for easier picking, but an already-selected
  // student stays visible even after switching the class filter — the
  // filter is just a browsing aid, not a way to silently drop a selection.
  const studentOptionsForLevy = studentClassFilter === 'all'
    ? studentOptions
    : studentOptions.filter((o) => o.classId === studentClassFilter || form.studentIds.includes(o.value));
  const studentOptionsById = new Map(studentOptions.map((o) => [o.value, o]));
  const selectedStudentOptions = form.studentIds.map((id) => studentOptionsById.get(id)).filter(Boolean);
  const removeSelectedStudent = (id) => setForm({ ...form, studentIds: form.studentIds.filter((v) => v !== id) });
  const clearSelectedStudents = () => setForm({ ...form, studentIds: [] });

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><LeviesIcon /></span>
        <div className="page-header-text">
          <h2>Levies</h2>
          <p className="page-subhead">
            Arbitrary, scoped, time-bound fees — graduation fee, canteen fee, trip levy, and the like. Collection here is
            kept separate from school fees. Set a one-time or recurring frequency and which students it applies to,
            then collect payments from the Collect Payments page.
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

      <form className="page-card" onSubmit={handleSubmit}>
        <PageCard.Body className="modal-form-grid">
        <div className="form-field">
          <label htmlFor="levy-name">Name</label>
          <input
            id="levy-name"
            placeholder="e.g. Graduation Fee, Canteen Fee"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            disabled={isSaving}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="levy-year">Academic year</label>
          <select
            id="levy-year"
            value={form.academicYearId}
            onChange={(e) => setForm({ ...form, academicYearId: e.target.value })}
            disabled={isSaving}
          >
            <option value="" disabled>Select year</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        <div className="form-field form-field-span-2">
          <label htmlFor="levy-description">Description (optional)</label>
          <input
            id="levy-description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            disabled={isSaving}
          />
        </div>
        <div className="form-field">
          <label htmlFor="levy-target-type">Who pays</label>
          <select
            id="levy-target-type"
            value={form.targetType}
            onChange={(e) => {
              setForm({ ...form, targetType: e.target.value });
              setScopePanelOpen(e.target.value === 'CLASS' || e.target.value === 'STUDENT');
            }}
            disabled={isSaving}
          >
            <option value="SCHOOL">{TARGET_TYPE_LABELS.SCHOOL}</option>
            <option value="CLASS">{TARGET_TYPE_LABELS.CLASS}</option>
            <option value="STUDENT">{TARGET_TYPE_LABELS.STUDENT}</option>
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="levy-amount">Default amount (GH₵)</label>
          <input
            id="levy-amount"
            type="number"
            min="0"
            step="0.01"
            value={form.amountPesewas}
            onChange={(e) => setForm({ ...form, amountPesewas: e.target.value })}
            disabled={isSaving}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="levy-frequency">How often it's charged</label>
          <select
            id="levy-frequency"
            value={form.frequency}
            onChange={(e) => setForm({ ...form, frequency: e.target.value })}
            disabled={isSaving}
          >
            {Object.entries(FREQUENCY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="levy-start-date">
            {form.frequency === 'ONE_TIME' ? 'Collection starts (optional)' : 'Collection starts — periods start counting from here'}
          </label>
          <DatePicker
            id="levy-start-date"
            value={form.startDate}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            disabled={isSaving}
            required={form.frequency !== 'ONE_TIME'}
          />
        </div>
        <div className="form-field">
          <label htmlFor="levy-due-date">Due date (optional)</label>
          <DatePicker
            id="levy-due-date"
            value={form.dueDate}
            onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
            disabled={isSaving}
          />
        </div>

        <div className="form-field form-field-span-2">
          <button type="button" className="fee-amount-toggle" onClick={() => setScopePanelOpen((v) => !v)}>
            {scopePanelOpen ? '▾' : '▸'}{' '}
            {form.targetType === 'CLASS' ? 'Choose classes' : form.targetType === 'STUDENT' ? 'Choose students' : 'Class overrides (optional)'}
          </button>
          {scopePanelOpen && form.targetType === 'STUDENT' && (
            <div className="fee-amount-class-panel">
              <div className="form-field">
                <label htmlFor="levy-student-class-filter">Filter students by class</label>
                <select
                  id="levy-student-class-filter"
                  value={studentClassFilter}
                  onChange={(e) => setStudentClassFilter(e.target.value)}
                  disabled={isSaving}
                >
                  <option value="all">All classes</option>
                  {classes.map((klass) => (
                    <option key={klass.id} value={klass.id}>{klass.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label id="levy-students-label">Students</label>
                <MultiSelect
                  options={studentOptionsForLevy}
                  values={form.studentIds}
                  onChange={(studentIds) => setForm({ ...form, studentIds })}
                  placeholder="Select students"
                  disabled={isSaving}
                  ariaLabelledBy="levy-students-label"
                  searchable
                />
              </div>
              <SelectedList
                title="Selected students"
                items={selectedStudentOptions}
                onRemove={removeSelectedStudent}
                onClearAll={clearSelectedStudents}
                emptyText="No students selected yet — use the field above to select some."
              />
            </div>
          )}
          {scopePanelOpen && form.targetType !== 'STUDENT' && (
            <div className="fee-amount-class-panel">
              {levels.map((level) => {
                const levelClasses = classes.filter((c) => c.levelId === level.id);
                if (levelClasses.length === 0) return null;
                return (
                  <div key={level.id}>
                    <p className="cell-muted" style={{ marginTop: 8, marginBottom: 4 }}>{level.name}</p>
                    {levelClasses.map((klass) => (
                      <div key={klass.id} className="fee-amount-class-row">
                        {form.targetType === 'CLASS' && (
                          <input
                            type="checkbox"
                            checked={!!classAmountsDraft[klass.id]?.checked}
                            onChange={() => toggleClassChecked(klass.id)}
                            disabled={isSaving}
                          />
                        )}
                        <span className="fee-amount-class-name">{klass.name}</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="fee-grid-input"
                          placeholder={form.targetType === 'SCHOOL' ? `Inherits GH₵${form.amountPesewas || '0.00'}` : 'Use default amount'}
                          value={classAmountsDraft[klass.id]?.amount || ''}
                          onChange={(e) => setClassAmount(klass.id, e.target.value)}
                          disabled={isSaving || (form.targetType === 'CLASS' && !classAmountsDraft[klass.id]?.checked)}
                        />
                      </div>
                    ))}
                  </div>
                );
              })}
              {classes.length === 0 && <p className="cell-muted">No classes configured yet.</p>}
            </div>
          )}
        </div>

        </PageCard.Body>

        <PageCard.Footer>
          <div className="modal-actions">
            {editingLevyId && (
              <button type="button" onClick={resetForm} disabled={isSaving}>Cancel edit</button>
            )}
            <button type="submit" disabled={isSaving || !form.name.trim() || !form.academicYearId || !form.amountPesewas}>
              {isSaving ? 'Saving…' : editingLevyId ? 'Save changes' : 'Create levy'}
            </button>
          </div>
        </PageCard.Footer>
      </form>

      <PageCard>
        <PageCard.Header>
          <div className="page-header-row">
            <h3>Existing levies</h3>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
        </PageCard.Header>

        <PageCard.Body flush>
          {isLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Name</th>
                    <th>Scope</th>
                    <th>Frequency</th>
                    <th>Window</th>
                    <th>Status</th>
                    <th className="cell-amount">Expected</th>
                    <th className="cell-amount">Collected</th>
                    <th className="cell-amount">Outstanding</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLevies.map((levy, index) => (
                    <tr key={levy.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>
                        <button type="button" className="link-button" onClick={() => navigate(`/admin/levies/${levy.id}`)}>
                          {levy.name}
                        </button>
                        {levy.description && <div className="cell-muted">{levy.description}</div>}
                      </td>
                      <td>{TARGET_TYPE_LABELS[levy.targetType]}</td>
                      <td className="cell-muted">{FREQUENCY_LABELS[levy.frequency] || FREQUENCY_LABELS.ONE_TIME}</td>
                      <td className="cell-muted">
                        {levy.startDate ? formatDate(levy.startDate) : '—'} – {levy.dueDate ? formatDate(levy.dueDate) : '—'}
                      </td>
                      <td>
                        <span className={`badge ${levy.status === 'ACTIVE' ? 'badge-status-active' : 'badge-status-closed'}`}>
                          {levy.status === 'ACTIVE' ? 'Active' : 'Closed'}
                        </span>
                      </td>
                      <td className="cell-amount">{formatGHS(levy.summary.totalExpectedPesewas)}</td>
                      <td className="cell-amount">{formatGHS(levy.summary.totalCollectedPesewas)}</td>
                      <td className="cell-amount">{formatGHS(levy.summary.totalOutstandingPesewas)}</td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-view"
                            onClick={() => navigate(`/admin/levies/${levy.id}`)}
                            aria-label={`View collection for ${levy.name}`}
                            title="Collection"
                          >
                            <EyeIcon />
                          </button>
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-edit"
                            onClick={() => setEditingLevyId(levy.id)}
                            aria-label={`Edit ${levy.name}`}
                            title="Edit"
                          >
                            <PencilIcon />
                          </button>
                          {levy.status === 'ACTIVE' ? (
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-void"
                              onClick={() => closeMutation.mutate(levy.id)}
                              disabled={closeMutation.isPending}
                              aria-label={`Close ${levy.name}`}
                              title="Close"
                            >
                              <CloseIcon />
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-reactivate"
                              onClick={() => reopenMutation.mutate(levy.id)}
                              disabled={reopenMutation.isPending}
                              aria-label={`Reopen ${levy.name}`}
                              title="Reopen"
                            >
                              <RepeatIcon />
                            </button>
                          )}
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-delete"
                            onClick={() => handleDelete(levy)}
                            disabled={deleteMutation.isPending}
                            aria-label={`Delete ${levy.name}`}
                            title="Delete"
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredLevies.length === 0 && (
                    <tr>
                      <td colSpan={10} className="cell-muted">No levies yet — create one above.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
