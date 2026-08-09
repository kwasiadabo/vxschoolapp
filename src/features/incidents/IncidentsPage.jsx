import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchIncidents, createIncident, updateIncident, setIncidentStatus, recordIncidentAction, deleteIncident,
} from './api';
import {
  CATEGORY_LABELS, SEVERITY_LABELS, STATUS_LABELS, ACTION_TYPE_LABELS, ACTION_STATUS_LABELS,
  CATEGORIES, SEVERITIES, STATUSES, ACTION_TYPES,
} from './constants';
import { fetchStudents } from '../students/api';
import { fetchStaff } from '../staff/api';
import { formatDate } from '../../lib/formatDate';
import { Modal } from '../../components/Modal';
import { SearchableSelect } from '../../components/SearchableSelect';
import { DatePicker } from '../../components/DatePicker';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PencilIcon, ClipboardCheckIcon, CheckIcon, RepeatIcon, TrashIcon, IssueIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];
const today = () => new Date().toISOString().slice(0, 10);

const emptyFilters = {
  subjectType: 'all', category: 'all', severity: 'all', status: 'all', from: '', to: '',
};
const emptyCreateForm = {
  subjectType: 'STUDENT', studentId: '', staffId: '', incidentDate: today(), category: '', severity: 'MINOR', description: '',
};
const emptyActionForm = {
  actionType: '', actionDate: today(), actionDetails: '', actionStatus: 'PENDING',
};

function subjectLabel(incident) {
  if (incident.subjectType === 'STUDENT') return incident.Student?.fullName || 'Unknown student';
  return incident.Staff?.fullName || 'Unknown staff';
}

export function IncidentsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [filters, setFilters] = useState(emptyFilters);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(emptyCreateForm);
  const [editingIncident, setEditingIncident] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [actionIncident, setActionIncident] = useState(null);
  const [actionForm, setActionForm] = useState(emptyActionForm);

  const queryParams = useMemo(() => {
    const params = {};
    if (filters.subjectType !== 'all') params.subjectType = filters.subjectType;
    if (filters.category !== 'all') params.category = filters.category;
    if (filters.severity !== 'all') params.severity = filters.severity;
    if (filters.status !== 'all') params.status = filters.status;
    if (filters.from) params.from = filters.from;
    if (filters.to) params.to = filters.to;
    return params;
  }, [filters]);

  const { data: incidents = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['incidents', queryParams],
    queryFn: () => fetchIncidents(queryParams),
  });

  const { data: students = EMPTY_ARRAY } = useQuery({
    queryKey: ['students'],
    queryFn: () => fetchStudents(),
    enabled: createOpen && createForm.subjectType === 'STUDENT',
  });
  const { data: staff = EMPTY_ARRAY } = useQuery({
    queryKey: ['staff', 'ACTIVE'],
    queryFn: () => fetchStaff('ACTIVE'),
    enabled: createOpen && createForm.subjectType === 'STAFF',
  });

  const hasActiveFilters = Object.entries(filters).some(([key, value]) => value && value !== emptyFilters[key]);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['incidents'] });

  const createMutation = useMutation({
    mutationFn: createIncident,
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      setCreateForm(emptyCreateForm);
      toast.success('Incident recorded.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to record incident.')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ incidentId, payload }) => updateIncident(incidentId, payload),
    onSuccess: () => {
      invalidate();
      setEditingIncident(null);
      toast.success('Incident updated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update incident.')),
  });

  const statusMutation = useMutation({
    mutationFn: ({ incidentId, status }) => setIncidentStatus(incidentId, status),
    onSuccess: () => {
      invalidate();
      toast.success('Status updated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update status.')),
  });

  const actionMutation = useMutation({
    mutationFn: ({ incidentId, payload }) => recordIncidentAction(incidentId, payload),
    onSuccess: () => {
      invalidate();
      setActionIncident(null);
      toast.success('Disciplinary action saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save disciplinary action.')),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteIncident,
    onSuccess: () => {
      invalidate();
      toast.success('Incident deleted.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to delete incident.')),
  });

  const openCreateModal = () => {
    setCreateForm(emptyCreateForm);
    setCreateOpen(true);
  };

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    createMutation.mutate({
      subjectType: createForm.subjectType,
      studentId: createForm.subjectType === 'STUDENT' ? createForm.studentId : undefined,
      staffId: createForm.subjectType === 'STAFF' ? createForm.staffId : undefined,
      incidentDate: createForm.incidentDate,
      category: createForm.category,
      severity: createForm.severity,
      description: createForm.description,
    });
  };

  const openEditModal = (incident) => {
    setEditingIncident(incident);
    setEditForm({
      incidentDate: incident.incidentDate,
      category: incident.category,
      severity: incident.severity,
      description: incident.description,
    });
  };

  const handleEditSubmit = (e) => {
    e.preventDefault();
    updateMutation.mutate({ incidentId: editingIncident.id, payload: editForm });
  };

  const openActionModal = (incident) => {
    setActionIncident(incident);
    setActionForm(incident.actionType ? {
      actionType: incident.actionType,
      actionDate: incident.actionDate || today(),
      actionDetails: incident.actionDetails || '',
      actionStatus: incident.actionStatus || 'PENDING',
    } : emptyActionForm);
  };

  const handleActionSubmit = (e) => {
    e.preventDefault();
    if (!actionForm.actionType) return;
    actionMutation.mutate({ incidentId: actionIncident.id, payload: actionForm });
  };

  const handleClearAction = () => {
    actionMutation.mutate({ incidentId: actionIncident.id, payload: { actionType: null } });
  };

  const handleDelete = async (incident) => {
    const ok = await confirm({
      title: 'Delete this incident?',
      message: `Delete the ${CATEGORY_LABELS[incident.category]} incident for ${subjectLabel(incident)}? This can't be undone.`,
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(incident.id);
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><IssueIcon /></span>
        <div>
          <h2>Incidents &amp; Disciplinary Actions</h2>
          <p className="page-subhead">
            Record incidents involving students or staff, and the disciplinary action (if any) taken in response.
            Filter by subject type, category, severity, or status to find a specific one quickly.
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

      <PageCard>
        <PageCard.Header>
          <div className="table-toolbar">
            <select value={filters.subjectType} onChange={(e) => setFilters({ ...filters, subjectType: e.target.value })}>
              <option value="all">Students &amp; staff</option>
              <option value="STUDENT">Students only</option>
              <option value="STAFF">Staff only</option>
            </select>
            <select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}>
              <option value="all">All categories</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
            </select>
            <select value={filters.severity} onChange={(e) => setFilters({ ...filters, severity: e.target.value })}>
              <option value="all">All severities</option>
              {SEVERITIES.map((s) => <option key={s} value={s}>{SEVERITY_LABELS[s]}</option>)}
            </select>
            <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
              <option value="all">All statuses</option>
              {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
            </select>
            <label className="form-field-inline-label">
              From
              <DatePicker value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
            </label>
            <label className="form-field-inline-label">
              To
              <DatePicker value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
            </label>
            {hasActiveFilters && (
              <button type="button" onClick={() => setFilters(emptyFilters)}>Clear filters</button>
            )}
            <div className="table-toolbar-actions">
              <button type="button" onClick={openCreateModal}>Record incident</button>
            </div>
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
                    <th>Date</th>
                    <th>Subject</th>
                    <th>Category</th>
                    <th>Severity</th>
                    <th>Status</th>
                    <th>Disciplinary action</th>
                    <th>Reported by</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {incidents.map((incident, index) => (
                    <tr key={incident.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td className="cell-muted">{formatDate(incident.incidentDate)}</td>
                      <td>
                        {subjectLabel(incident)}
                        <span className="fee-grid-category-badge"> {incident.subjectType === 'STUDENT' ? 'Student' : 'Staff'}</span>
                      </td>
                      <td>{CATEGORY_LABELS[incident.category] || incident.category}</td>
                      <td><span className={`badge badge-severity-${incident.severity.toLowerCase()}`}>{SEVERITY_LABELS[incident.severity]}</span></td>
                      <td><span className={`badge badge-status-${incident.status.toLowerCase()}`}>{STATUS_LABELS[incident.status]}</span></td>
                      <td className="cell-muted">
                        {incident.actionType
                          ? `${ACTION_TYPE_LABELS[incident.actionType]} (${ACTION_STATUS_LABELS[incident.actionStatus] || incident.actionStatus})`
                          : '—'}
                      </td>
                      <td className="cell-muted">{incident.reportedBy?.fullName || incident.reportedBy?.email || '—'}</td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-edit"
                            onClick={() => openEditModal(incident)}
                            aria-label={`Edit ${subjectLabel(incident)}'s incident`}
                            title="Edit"
                          >
                            <PencilIcon />
                          </button>
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-assign"
                            onClick={() => openActionModal(incident)}
                            aria-label={`${incident.actionType ? 'Edit' : 'Record'} disciplinary action for ${subjectLabel(incident)}`}
                            title={incident.actionType ? 'Edit action' : 'Record action'}
                          >
                            <ClipboardCheckIcon />
                          </button>
                          <button
                            type="button"
                            className={`row-icon-btn ${incident.status === 'OPEN' ? 'row-icon-btn-approve' : 'row-icon-btn-reactivate'}`}
                            onClick={() => statusMutation.mutate({
                              incidentId: incident.id, status: incident.status === 'OPEN' ? 'RESOLVED' : 'OPEN',
                            })}
                            disabled={statusMutation.isPending}
                            aria-label={`${incident.status === 'OPEN' ? 'Mark resolved' : 'Reopen'} — ${subjectLabel(incident)}'s incident`}
                            title={incident.status === 'OPEN' ? 'Mark resolved' : 'Reopen'}
                          >
                            {incident.status === 'OPEN' ? <CheckIcon /> : <RepeatIcon />}
                          </button>
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-delete"
                            onClick={() => handleDelete(incident)}
                            aria-label={`Delete ${subjectLabel(incident)}'s incident`}
                            title="Delete"
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {incidents.length === 0 && (
                    <tr>
                      <td colSpan={9} className="cell-muted">No incidents match these filters.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Record incident" xwide>
        <form className="modal-form modal-form-grid modal-form-grid-3" onSubmit={handleCreateSubmit}>
          <div className="form-field">
            <label htmlFor="incident-subject-type">Involves</label>
            <select
              id="incident-subject-type"
              value={createForm.subjectType}
              onChange={(e) => setCreateForm((prev) => ({
                ...prev, subjectType: e.target.value, studentId: '', staffId: '',
              }))}
              disabled={createMutation.isPending}
            >
              <option value="STUDENT">A student</option>
              <option value="STAFF">A staff member</option>
            </select>
          </div>
          {createForm.subjectType === 'STUDENT' ? (
            <div className="form-field wide-select form-field-span-2">
              <label id="incident-student-label">Student</label>
              <SearchableSelect
                options={students.map((s) => ({ value: s.id, label: `${s.fullName} (${s.studentNumber})` }))}
                value={createForm.studentId}
                onChange={(value) => setCreateForm((prev) => ({ ...prev, studentId: value }))}
                placeholder="Select student"
                disabled={createMutation.isPending}
                ariaLabelledBy="incident-student-label"
              />
            </div>
          ) : (
            <div className="form-field wide-select form-field-span-2">
              <label id="incident-staff-label">Staff member</label>
              <SearchableSelect
                options={staff.map((s) => ({ value: s.id, label: s.fullName }))}
                value={createForm.staffId}
                onChange={(value) => setCreateForm((prev) => ({ ...prev, staffId: value }))}
                placeholder="Select staff member"
                disabled={createMutation.isPending}
                ariaLabelledBy="incident-staff-label"
              />
            </div>
          )}
          <div className="form-field">
            <label htmlFor="incident-date">Date</label>
            <DatePicker
              id="incident-date"
              value={createForm.incidentDate}
              onChange={(e) => setCreateForm((prev) => ({ ...prev, incidentDate: e.target.value }))}
              disabled={createMutation.isPending}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="incident-category">Category</label>
            <select
              id="incident-category"
              value={createForm.category}
              onChange={(e) => setCreateForm((prev) => ({ ...prev, category: e.target.value }))}
              disabled={createMutation.isPending}
              required
            >
              <option value="" disabled>Select category</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="incident-severity">Severity</label>
            <select
              id="incident-severity"
              value={createForm.severity}
              onChange={(e) => setCreateForm((prev) => ({ ...prev, severity: e.target.value }))}
              disabled={createMutation.isPending}
            >
              {SEVERITIES.map((s) => <option key={s} value={s}>{SEVERITY_LABELS[s]}</option>)}
            </select>
          </div>
          <div className="form-field form-field-span-2">
            <label htmlFor="incident-description">Description</label>
            <textarea
              id="incident-description"
              rows={4}
              value={createForm.description}
              onChange={(e) => setCreateForm((prev) => ({ ...prev, description: e.target.value }))}
              disabled={createMutation.isPending}
              required
            />
          </div>
          <div className="modal-actions">
            <button type="button" onClick={() => setCreateOpen(false)} disabled={createMutation.isPending}>Cancel</button>
            <button
              type="submit"
              disabled={createMutation.isPending || !createForm.category || !createForm.description.trim()
                || (createForm.subjectType === 'STUDENT' ? !createForm.studentId : !createForm.staffId)}
            >
              {createMutation.isPending ? 'Saving…' : 'Record incident'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={editingIncident !== null} onClose={() => setEditingIncident(null)} title="Edit incident">
        {editForm && (
          <form className="modal-form" onSubmit={handleEditSubmit}>
            <div className="form-field">
              <label htmlFor="edit-incident-date">Date</label>
              <DatePicker
                id="edit-incident-date"
                value={editForm.incidentDate}
                onChange={(e) => setEditForm((prev) => ({ ...prev, incidentDate: e.target.value }))}
                disabled={updateMutation.isPending}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="edit-incident-category">Category</label>
              <select
                id="edit-incident-category"
                value={editForm.category}
                onChange={(e) => setEditForm((prev) => ({ ...prev, category: e.target.value }))}
                disabled={updateMutation.isPending}
              >
                {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="edit-incident-severity">Severity</label>
              <select
                id="edit-incident-severity"
                value={editForm.severity}
                onChange={(e) => setEditForm((prev) => ({ ...prev, severity: e.target.value }))}
                disabled={updateMutation.isPending}
              >
                {SEVERITIES.map((s) => <option key={s} value={s}>{SEVERITY_LABELS[s]}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="edit-incident-description">Description</label>
              <textarea
                id="edit-incident-description"
                rows={4}
                value={editForm.description}
                onChange={(e) => setEditForm((prev) => ({ ...prev, description: e.target.value }))}
                disabled={updateMutation.isPending}
                required
              />
            </div>
            <div className="modal-actions">
              <button type="button" onClick={() => setEditingIncident(null)} disabled={updateMutation.isPending}>Cancel</button>
              <button type="submit" disabled={updateMutation.isPending || !editForm.description.trim()}>
                {updateMutation.isPending ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={actionIncident !== null} onClose={() => setActionIncident(null)} title="Disciplinary action">
        <form className="modal-form" onSubmit={handleActionSubmit}>
          <div className="form-field">
            <label htmlFor="action-type">Action</label>
            <select
              id="action-type"
              value={actionForm.actionType}
              onChange={(e) => setActionForm((prev) => ({ ...prev, actionType: e.target.value }))}
              disabled={actionMutation.isPending}
            >
              <option value="" disabled>Select action</option>
              {ACTION_TYPES.map((a) => <option key={a} value={a}>{ACTION_TYPE_LABELS[a]}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="action-date">Date</label>
            <DatePicker
              id="action-date"
              value={actionForm.actionDate}
              onChange={(e) => setActionForm((prev) => ({ ...prev, actionDate: e.target.value }))}
              disabled={actionMutation.isPending}
            />
          </div>
          <div className="form-field">
            <label htmlFor="action-status">Status</label>
            <select
              id="action-status"
              value={actionForm.actionStatus}
              onChange={(e) => setActionForm((prev) => ({ ...prev, actionStatus: e.target.value }))}
              disabled={actionMutation.isPending}
            >
              <option value="PENDING">Pending</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="action-details">Details</label>
            <textarea
              id="action-details"
              rows={3}
              placeholder="e.g. 3-day suspension, returns 2026-07-15"
              value={actionForm.actionDetails}
              onChange={(e) => setActionForm((prev) => ({ ...prev, actionDetails: e.target.value }))}
              disabled={actionMutation.isPending}
            />
          </div>
          <div className="modal-actions">
            {actionIncident?.actionType && (
              <button type="button" className="button-link" onClick={handleClearAction} disabled={actionMutation.isPending}>
                Clear action
              </button>
            )}
            <button type="button" onClick={() => setActionIncident(null)} disabled={actionMutation.isPending}>Cancel</button>
            <button type="submit" disabled={actionMutation.isPending || !actionForm.actionType}>
              {actionMutation.isPending ? 'Saving…' : 'Save action'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
