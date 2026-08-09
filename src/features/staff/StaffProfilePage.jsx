import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchStaff, fetchStaffDocuments, createStaffDocument, deleteStaffDocument,
  fetchStaffAppraisals, createStaffAppraisal, deleteStaffAppraisal,
  fetchUnlinkedUsers, createStaffLogin, resetStaffLoginPassword, linkStaffToUser,
  fetchStaffLeaveRequests, updateLeaveRequestStatus,
} from './api';
import { fetchRoles } from '../users/api';
import { fetchIncidents } from '../incidents/api';
import { CATEGORY_LABELS, SEVERITY_LABELS, ACTION_TYPE_LABELS, ACTION_STATUS_LABELS } from '../incidents/constants';
import { formatDate } from '../../lib/formatDate';
import { Modal } from '../../components/Modal';
import { SearchableSelect } from '../../components/SearchableSelect';
import { MultiSelect } from '../../components/MultiSelect';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { roleDisplayLabel } from '../../lib/permissions';
import { TrashIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const STAFF_TYPE_LABELS = {
  TEACHING: 'Teaching',
  NON_TEACHING: 'Non-Teaching',
};

const STATUS_LABELS = {
  ACTIVE: 'Active',
  SEPARATED: 'Separated',
};

const SEPARATION_TYPE_LABELS = {
  RESIGNATION: 'Resignation',
  TERMINATION: 'Termination',
  RETIREMENT: 'Retirement',
  END_OF_CONTRACT: 'End of contract',
};

const EMPTY_ARRAY = [];

const DOCUMENT_TYPE_LABELS = {
  CONTRACT: 'Contract',
  ID: 'ID',
  CERTIFICATE: 'Certificate',
  LICENSE: 'License',
  CV: 'CV / Resume',
  COVER_LETTER: 'Cover letter',
  OTHER: 'Other',
};

const REQUEST_TYPE_LABELS = { LEAVE: 'Leave of absence', DUTY_EXCUSE: 'Excuse from duty' };
const LEAVE_TYPE_LABELS = {
  ANNUAL: 'Annual', SICK: 'Sick', MATERNITY: 'Maternity', PATERNITY: 'Paternity',
  PERSONAL: 'Personal', UNPAID: 'Unpaid', OTHER: 'Other',
};
const REQUEST_STATUS_LABELS = { PENDING: 'Pending', APPROVED: 'Approved', DENIED: 'Denied' };

const ALLOWED_DOCUMENT_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024; // 5MB — mirrors backend/src/middleware/staffDocumentUpload.js's limit.

const emptyDocumentForm = {
  documentType: 'CONTRACT', title: '', issueDate: '', expiryDate: '', notes: '',
};

// Duplicated locally rather than extracted to a shared lib — same precedent
// as AnalyticsPage.jsx's own daysLeft helper.
function daysLeft(expiryDate) {
  if (!expiryDate) return null;
  return Math.ceil((new Date(expiryDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000));
}

// Reuses ActivityRating's exact vocabulary (see backend/src/models/staffappraisal.js).
const RATING_LABELS = {
  BEGINNING: 'Beginning',
  DEVELOPING: 'Developing',
  PROFICIENT: 'Proficient',
  EXCELLING: 'Excelling',
};

const emptyAppraisalForm = {
  reviewerStaffId: '', reviewDate: '', rating: 'PROFICIENT', comments: '',
};

function OverviewTab({ staff }) {
  return (
    <dl className="student-profile-details">
      <dt>Phone</dt>
      <dd>{staff.phone || '—'}</dd>
      <dt>Email</dt>
      <dd>{staff.email || '—'}</dd>
      <dt>Gender</dt>
      <dd>{staff.gender === 'MALE' ? 'Male' : staff.gender === 'FEMALE' ? 'Female' : '—'}</dd>
      <dt>Date of birth</dt>
      <dd>{formatDate(staff.dateOfBirth)}</dd>
      <dt>Date hired</dt>
      <dd>{formatDate(staff.dateHired)}</dd>
      <dt>Position</dt>
      <dd>{staff.position}</dd>
      <dt>Type of staff</dt>
      <dd>{STAFF_TYPE_LABELS[staff.staffType] || staff.staffType}</dd>
      <dt>Qualification</dt>
      <dd>{staff.qualification}</dd>
      <dt>SSNIT number</dt>
      <dd>{staff.ssnitNumber || '—'}</dd>
      <dt>Ghana Card number / TIN</dt>
      <dd>{staff.ghanaCardNumber || '—'}</dd>
      <dt>Bank</dt>
      <dd>
        {staff.bankName
          ? `${staff.bankName}${staff.bankBranch ? ` · ${staff.bankBranch}` : ''}`
          : '—'}
      </dd>
      <dt>Bank account</dt>
      <dd>
        {staff.bankAccountNumber
          ? `${staff.bankAccountNumber}${staff.bankAccountName ? ` · ${staff.bankAccountName}` : ''}`
          : '—'}
      </dd>
      {staff.status !== 'ACTIVE' && (
        <>
          <dt>Separation type</dt>
          <dd>{SEPARATION_TYPE_LABELS[staff.separationType] || staff.separationType}</dd>
          <dt>Last working day</dt>
          <dd>{staff.lastWorkingDay ? formatDate(staff.lastWorkingDay) : '—'}</dd>
          <dt>Reason</dt>
          <dd>{staff.separationReason || '—'}</dd>
          <dt>Rehire eligible</dt>
          <dd>{staff.rehireEligible === true ? 'Yes' : staff.rehireEligible === false ? 'No' : '—'}</dd>
        </>
      )}
    </dl>
  );
}

function DisciplinaryTab({ staffId }) {
  const { data: incidents = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['incidents', { staffId, subjectType: 'STAFF' }],
    queryFn: () => fetchIncidents({ staffId, subjectType: 'STAFF' }),
  });

  if (isLoading) return <p>Loading…</p>;
  if (incidents.length === 0) return <p className="cell-muted">No disciplinary records for this staff member.</p>;

  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Date</th><th>Category</th><th>Severity</th><th>Description</th><th>Action taken</th><th>Action status</th>
          </tr>
        </thead>
        <tbody>
          {incidents.map((incident) => (
            <tr key={incident.id}>
              <td className="cell-muted">{formatDate(incident.incidentDate)}</td>
              <td>{CATEGORY_LABELS[incident.category] || incident.category}</td>
              <td><span className={`badge badge-severity-${incident.severity.toLowerCase()}`}>{SEVERITY_LABELS[incident.severity]}</span></td>
              <td>{incident.description}</td>
              <td className="cell-muted">{incident.actionType ? (ACTION_TYPE_LABELS[incident.actionType] || incident.actionType) : '—'}</td>
              <td className="cell-muted">{incident.actionStatus ? (ACTION_STATUS_LABELS[incident.actionStatus] || incident.actionStatus) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ContractsTab({ staffId }) {
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [form, setForm] = useState(emptyDocumentForm);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const fileInputRef = useRef(null);

  const { data: documents = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['staff-documents', staffId],
    queryFn: () => fetchStaffDocuments(staffId),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['staff-documents', staffId] });

  const closeModal = () => {
    setUploadOpen(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const createMutation = useMutation({
    mutationFn: (payload) => createStaffDocument(staffId, payload),
    onSuccess: () => {
      invalidate();
      toast.success('Document uploaded.');
      closeModal();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to upload document.')),
  });

  const deleteMutation = useMutation({
    mutationFn: (documentId) => deleteStaffDocument(staffId, documentId),
    onSuccess: () => {
      invalidate();
      toast.success('Document deleted.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to delete document.')),
  });

  const openModal = () => {
    setForm(emptyDocumentForm);
    setFile(null);
    setFileError(null);
    setUploadOpen(true);
  };

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0] || null;
    setFileError(null);
    if (!selected) {
      setFile(null);
      return;
    }
    if (!ALLOWED_DOCUMENT_TYPES.includes(selected.type)) {
      setFileError('File must be a PDF, PNG, JPEG, or WebP.');
      e.target.value = '';
      return;
    }
    if (selected.size > MAX_DOCUMENT_BYTES) {
      setFileError('File must be 5MB or smaller.');
      e.target.value = '';
      return;
    }
    setFile(selected);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!file) {
      setFileError('A file is required.');
      return;
    }
    createMutation.mutate({ ...form, file });
  };

  const handleDelete = async (doc) => {
    const ok = await confirm({
      title: 'Delete this document?',
      message: `Delete "${doc.title}"? This cannot be undone.`,
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    deleteMutation.mutate(doc.id);
  };

  if (isLoading) return <p>Loading…</p>;

  return (
    <div>
      <div className="table-toolbar">
        <button type="button" onClick={openModal}>Upload document</button>
      </div>

      {documents.length === 0 ? (
        <p className="cell-muted">No documents on file for this staff member.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Type</th><th>Title</th><th>Issued</th><th>Expires</th><th>Notes</th><th></th>
              </tr>
            </thead>
            <tbody>
              {documents.map((doc) => {
                const remaining = daysLeft(doc.expiryDate);
                return (
                  <tr key={doc.id}>
                    <td>{DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType}</td>
                    <td><a href={doc.fileUrl} target="_blank" rel="noreferrer">{doc.title}</a></td>
                    <td className="cell-muted">{doc.issueDate ? formatDate(doc.issueDate) : '—'}</td>
                    <td className="cell-muted">
                      {doc.expiryDate ? formatDate(doc.expiryDate) : '—'}
                      {doc.expiryDate && remaining !== null && remaining <= 30 && (
                        <span className="badge badge-expiry-warning">Expires in {remaining} days</span>
                      )}
                    </td>
                    <td className="cell-muted">{doc.notes || '—'}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="row-icon-btn row-icon-btn-delete"
                          onClick={() => handleDelete(doc)}
                          disabled={deleteMutation.isPending}
                          aria-label={`Delete ${doc.title}`}
                          title="Delete"
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={uploadOpen} onClose={closeModal} title="Upload document">
        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="document-file">File *</label>
            <input
              id="document-file"
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              disabled={createMutation.isPending}
            />
            {fileError && <span className="auth-field-error" role="alert">{fileError}</span>}
          </div>
          <div className="form-field">
            <label htmlFor="document-type">Document type</label>
            <select
              id="document-type"
              value={form.documentType}
              onChange={(e) => setForm({ ...form, documentType: e.target.value })}
              disabled={createMutation.isPending}
            >
              {Object.entries(DOCUMENT_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="document-title">Title *</label>
            <input
              id="document-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              disabled={createMutation.isPending}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="document-issue-date">Issue date</label>
            <DatePicker
              id="document-issue-date"
              value={form.issueDate}
              onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
              disabled={createMutation.isPending}
            />
          </div>
          <div className="form-field">
            <label htmlFor="document-expiry-date">Expiry date</label>
            <DatePicker
              id="document-expiry-date"
              value={form.expiryDate}
              onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              disabled={createMutation.isPending}
            />
          </div>
          <div className="form-field">
            <label htmlFor="document-notes">Notes</label>
            <input
              id="document-notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              disabled={createMutation.isPending}
            />
          </div>
          <div className="modal-actions">
            <button type="button" onClick={closeModal} disabled={createMutation.isPending}>Cancel</button>
            <button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Uploading…' : 'Upload'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function AppraisalsTab({ staffId }) {
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyAppraisalForm);

  const { data: appraisals = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['staff-appraisals', staffId],
    queryFn: () => fetchStaffAppraisals(staffId),
  });

  // ACTIVE only — separated staff aren't valid reviewer picks going forward.
  const { data: activeStaff = EMPTY_ARRAY } = useQuery({
    queryKey: ['staff', 'ACTIVE'],
    queryFn: () => fetchStaff('ACTIVE'),
  });

  const reviewerOptions = activeStaff
    .filter((member) => member.id !== staffId)
    .map((member) => ({ value: member.id, label: member.fullName }));

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['staff-appraisals', staffId] });

  const closeModal = () => setModalOpen(false);

  const createMutation = useMutation({
    mutationFn: (payload) => createStaffAppraisal(staffId, payload),
    onSuccess: () => {
      invalidate();
      toast.success('Appraisal added.');
      closeModal();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to add appraisal.')),
  });

  const deleteMutation = useMutation({
    mutationFn: (appraisalId) => deleteStaffAppraisal(staffId, appraisalId),
    onSuccess: () => {
      invalidate();
      toast.success('Appraisal deleted.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to delete appraisal.')),
  });

  const openModal = () => {
    setForm(emptyAppraisalForm);
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.reviewerStaffId) return;
    createMutation.mutate(form);
  };

  const handleDelete = async (appraisal) => {
    const ok = await confirm({
      title: 'Delete this appraisal?',
      message: 'This cannot be undone.',
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    deleteMutation.mutate(appraisal.id);
  };

  if (isLoading) return <p>Loading…</p>;

  return (
    <div>
      <div className="table-toolbar">
        <button type="button" onClick={openModal}>Add appraisal</button>
      </div>

      {appraisals.length === 0 ? (
        <p className="cell-muted">No appraisals recorded for this staff member.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Date</th><th>Reviewer</th><th>Rating</th><th>Comments</th><th></th></tr>
            </thead>
            <tbody>
              {appraisals.map((appraisal) => (
                <tr key={appraisal.id}>
                  <td className="cell-muted">{formatDate(appraisal.reviewDate)}</td>
                  <td>{appraisal.reviewer?.fullName || '—'}</td>
                  <td>
                    <span className={`badge badge-rating-${appraisal.rating.toLowerCase()}`}>
                      {RATING_LABELS[appraisal.rating] || appraisal.rating}
                    </span>
                  </td>
                  <td>{appraisal.comments || '—'}</td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="row-icon-btn row-icon-btn-delete"
                        onClick={() => handleDelete(appraisal)}
                        disabled={deleteMutation.isPending}
                        aria-label={`Delete appraisal by ${appraisal.reviewer?.fullName || 'reviewer'}`}
                        title="Delete"
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={closeModal} title="Add appraisal">
        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label id="appraisal-reviewer-label" htmlFor="appraisal-reviewer">Reviewer *</label>
            <SearchableSelect
              options={reviewerOptions}
              value={form.reviewerStaffId}
              onChange={(value) => setForm({ ...form, reviewerStaffId: value })}
              placeholder="Select reviewer…"
              ariaLabelledBy="appraisal-reviewer-label"
              disabled={createMutation.isPending}
            />
          </div>
          <div className="form-field">
            <label htmlFor="appraisal-review-date">Review date *</label>
            <DatePicker
              id="appraisal-review-date"
              value={form.reviewDate}
              onChange={(e) => setForm({ ...form, reviewDate: e.target.value })}
              disabled={createMutation.isPending}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="appraisal-rating">Rating</label>
            <select
              id="appraisal-rating"
              value={form.rating}
              onChange={(e) => setForm({ ...form, rating: e.target.value })}
              disabled={createMutation.isPending}
            >
              {Object.entries(RATING_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="appraisal-comments">Comments</label>
            <textarea
              id="appraisal-comments"
              value={form.comments}
              onChange={(e) => setForm({ ...form, comments: e.target.value })}
              disabled={createMutation.isPending}
              rows={4}
            />
          </div>
          <div className="modal-actions">
            <button type="button" onClick={closeModal} disabled={createMutation.isPending}>Cancel</button>
            <button type="submit" disabled={createMutation.isPending || !form.reviewerStaffId}>
              {createMutation.isPending ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function LeaveTab({ staffId }) {
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [denyTarget, setDenyTarget] = useState(null);
  const [denyNotes, setDenyNotes] = useState('');

  const { data: requests = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['staff-leave-requests', staffId],
    queryFn: () => fetchStaffLeaveRequests(staffId),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['staff-leave-requests', staffId] });

  const decideMutation = useMutation({
    mutationFn: ({ id, payload }) => updateLeaveRequestStatus(id, payload),
    onSuccess: (_, { payload }) => {
      invalidate();
      toast.success(payload.status === 'APPROVED' ? 'Request approved.' : 'Request denied.');
      setDenyTarget(null);
      setDenyNotes('');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update this request.')),
  });

  const handleApprove = async (request) => {
    const ok = await confirm({
      title: 'Approve this request?',
      message: `Approve ${REQUEST_TYPE_LABELS[request.requestType]} for ${request.startDate === request.endDate ? formatDate(request.startDate) : `${formatDate(request.startDate)} – ${formatDate(request.endDate)}`}?`,
      confirmLabel: 'Approve',
    });
    if (!ok) return;
    decideMutation.mutate({ id: request.id, payload: { status: 'APPROVED' } });
  };

  const openDenyModal = (request) => {
    setDenyTarget(request);
    setDenyNotes('');
  };

  const handleDenySubmit = (e) => {
    e.preventDefault();
    decideMutation.mutate({ id: denyTarget.id, payload: { status: 'DENIED', decisionNotes: denyNotes || undefined } });
  };

  if (isLoading) return <p>Loading…</p>;
  if (requests.length === 0) return <p className="cell-muted">No leave or duty-excuse requests from this staff member.</p>;

  return (
    <div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Type</th><th>Dates</th><th>Reason</th><th>Status</th><th>Decided by</th><th></th>
            </tr>
          </thead>
          <tbody>
            {requests.map((r) => (
              <tr key={r.id}>
                <td>
                  {REQUEST_TYPE_LABELS[r.requestType]}
                  {r.leaveType && <span className="cell-muted"> — {LEAVE_TYPE_LABELS[r.leaveType]}</span>}
                </td>
                <td className="cell-muted">
                  {r.startDate === r.endDate ? formatDate(r.startDate) : `${formatDate(r.startDate)} – ${formatDate(r.endDate)}`}
                </td>
                <td>{r.reason}</td>
                <td><span className={`badge badge-status-${r.status.toLowerCase()}`}>{REQUEST_STATUS_LABELS[r.status]}</span></td>
                <td className="cell-muted">{r.decidedBy?.fullName || '—'}</td>
                <td>
                  {r.status === 'PENDING' && (
                    <div className="row-actions">
                      <button type="button" disabled={decideMutation.isPending} onClick={() => handleApprove(r)}>
                        Approve
                      </button>
                      <button type="button" disabled={decideMutation.isPending} onClick={() => openDenyModal(r)}>
                        Deny
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={!!denyTarget} onClose={() => setDenyTarget(null)} title="Deny request">
        <form className="modal-form" onSubmit={handleDenySubmit}>
          <div className="form-field form-field-span-2">
            <label htmlFor="deny-notes">Reason (optional, shown to the staff member)</label>
            <textarea
              id="deny-notes"
              rows={3}
              value={denyNotes}
              onChange={(e) => setDenyNotes(e.target.value)}
              disabled={decideMutation.isPending}
            />
          </div>
          <div className="modal-actions">
            <button type="button" onClick={() => setDenyTarget(null)} disabled={decideMutation.isPending}>Cancel</button>
            <button type="submit" disabled={decideMutation.isPending}>
              {decideMutation.isPending ? 'Saving…' : 'Deny request'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function LoginTab({ staffId, member }) {
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const { data: unlinkedUsers = EMPTY_ARRAY } = useQuery({
    queryKey: ['staff-unlinked-users'],
    queryFn: fetchUnlinkedUsers,
  });

  const { data: roleOptions = EMPTY_ARRAY } = useQuery({
    queryKey: ['roles'],
    queryFn: fetchRoles,
  });

  const [loginModalMode, setLoginModalMode] = useState(null); // null | 'create' | 'link'
  const [loginRoles, setLoginRoles] = useState([]);
  const [linkUserId, setLinkUserId] = useState('');

  const closeLoginModal = () => {
    setLoginModalMode(null);
    setLoginRoles([]);
    setLinkUserId('');
  };

  const invalidateLogins = () => {
    queryClient.invalidateQueries({ queryKey: ['staff'] });
    queryClient.invalidateQueries({ queryKey: ['staff-unlinked-users'] });
  };

  const createLoginMutation = useMutation({
    mutationFn: (roles) => createStaffLogin(staffId, roles),
    onSuccess: (created) => {
      invalidateLogins();
      closeLoginModal();
      toast.success(
        `Login created for ${created.email}. Temporary password: "${created.defaultPassword}" — they'll be asked to change it at first login.`,
        { duration: 12000 },
      );
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to create login.')),
  });

  const linkUserMutation = useMutation({
    mutationFn: (userId) => linkStaffToUser(staffId, userId),
    onSuccess: () => {
      invalidateLogins();
      closeLoginModal();
      toast.success('Account linked.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to link account.')),
  });

  const resetLoginMutation = useMutation({
    mutationFn: () => resetStaffLoginPassword(staffId),
    onSuccess: (result) => {
      toast.success(
        `Password reset. Temporary password: "${result.defaultPassword}" — they'll be asked to change it at first login.`,
        { duration: 12000 },
      );
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to reset password.')),
  });

  const handleResetLogin = async () => {
    const ok = await confirm({
      title: 'Reset this login password?',
      message: `Reset the password for ${member.fullName}'s login to the default password?`,
      confirmLabel: 'Reset password',
    });
    if (!ok) return;
    resetLoginMutation.mutate();
  };

  const handleCreateLoginSubmit = (e) => {
    e.preventDefault();
    if (loginRoles.length === 0) return;
    createLoginMutation.mutate(loginRoles);
  };

  const handleLinkUserSubmit = (e) => {
    e.preventDefault();
    if (!linkUserId) return;
    linkUserMutation.mutate(linkUserId);
  };

  return (
    <div>
      {member.User ? (
        <dl className="student-profile-details">
          <dt>Login email</dt>
          <dd>{member.User.email}</dd>
        </dl>
      ) : (
        <p className="cell-muted">This staff member does not have a login yet.</p>
      )}

      <div className="table-toolbar">
        {member.User ? (
          <button type="button" onClick={handleResetLogin} disabled={resetLoginMutation.isPending}>
            {resetLoginMutation.isPending ? 'Resetting…' : 'Reset password'}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setLoginModalMode('create')}
              disabled={!member.email}
              title={!member.email ? 'Add an email for this staff member first' : undefined}
            >
              Create login
            </button>
            {unlinkedUsers.length > 0 && (
              <button type="button" onClick={() => setLoginModalMode('link')}>Link existing account</button>
            )}
          </>
        )}
      </div>

      <Modal
        open={loginModalMode !== null}
        onClose={closeLoginModal}
        title={loginModalMode === 'link' ? 'Link existing account' : 'Create login'}
      >
        {loginModalMode === 'link' ? (
          <form className="modal-form" onSubmit={handleLinkUserSubmit}>
            <div className="form-field">
              <label id="link-user-label">Account</label>
              <SearchableSelect
                options={unlinkedUsers.map((u) => ({
                  value: u.id,
                  label: `${u.fullName || u.email} (${u.email})`,
                }))}
                value={linkUserId}
                onChange={setLinkUserId}
                placeholder="Select an account"
                disabled={linkUserMutation.isPending}
                ariaLabelledBy="link-user-label"
              />
              <p className="form-field-hint">Only accounts not already linked to a staff member or a parent are listed.</p>
            </div>
            <div className="modal-actions">
              <button type="button" onClick={closeLoginModal} disabled={linkUserMutation.isPending}>Cancel</button>
              <button type="submit" disabled={linkUserMutation.isPending || !linkUserId}>
                {linkUserMutation.isPending ? 'Linking…' : 'Link account'}
              </button>
            </div>
          </form>
        ) : (
          <form className="modal-form" onSubmit={handleCreateLoginSubmit}>
            <div className="form-field">
              <label id="login-roles-label">Roles</label>
              <MultiSelect
                options={roleOptions.map((role) => ({ value: role.name, label: roleDisplayLabel(role.name) }))}
                values={loginRoles}
                onChange={setLoginRoles}
                placeholder="Select roles"
                disabled={createLoginMutation.isPending}
                ariaLabelledBy="login-roles-label"
              />
            </div>
            <div className="modal-actions">
              <button type="button" onClick={closeLoginModal} disabled={createLoginMutation.isPending}>Cancel</button>
              <button type="submit" disabled={createLoginMutation.isPending || loginRoles.length === 0}>
                {createLoginMutation.isPending ? 'Creating…' : 'Create login'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

export function StaffProfilePage() {
  const { staffId } = useParams();
  const [activeTab, setActiveTab] = useState('overview');

  const { data: staff = [], isLoading } = useQuery({
    queryKey: ['staff'],
    queryFn: () => fetchStaff(),
  });

  const member = staff.find((s) => s.id === staffId);

  if (isLoading) return <p>Loading…</p>;
  if (!member) return <p className="cell-muted">This staff member could not be found.</p>;

  return (
    <div>
      <Link to="/admin/staff" className="back-link">← Back to Staff</Link>

      <div className="student-profile">
        <span className="avatar avatar-lg">{member.fullName.charAt(0)}</span>
        <h3>{member.fullName}</h3>
        <div className="student-profile-badges">
          <span className="badge">{member.position}</span>
          <span className={`badge badge-status-${member.status.toLowerCase()}`}>{STATUS_LABELS[member.status]}</span>
        </div>
      </div>

      <div className="tabs">
        <button type="button" className={`tab-button${activeTab === 'overview' ? ' active' : ''}`} onClick={() => setActiveTab('overview')}>
          Overview
        </button>
        <button type="button" className={`tab-button${activeTab === 'disciplinary' ? ' active' : ''}`} onClick={() => setActiveTab('disciplinary')}>
          Disciplinary
        </button>
        <button type="button" className={`tab-button${activeTab === 'contracts' ? ' active' : ''}`} onClick={() => setActiveTab('contracts')}>
          Documents
        </button>
        <button type="button" className={`tab-button${activeTab === 'appraisals' ? ' active' : ''}`} onClick={() => setActiveTab('appraisals')}>
          Appraisals
        </button>
        <button type="button" className={`tab-button${activeTab === 'leave' ? ' active' : ''}`} onClick={() => setActiveTab('leave')}>
          Leave
        </button>
        <button type="button" className={`tab-button${activeTab === 'login' ? ' active' : ''}`} onClick={() => setActiveTab('login')}>
          Login
        </button>
      </div>

      {activeTab === 'overview' && <OverviewTab staff={member} />}
      {activeTab === 'disciplinary' && <DisciplinaryTab staffId={member.id} />}
      {activeTab === 'contracts' && <ContractsTab staffId={member.id} />}
      {activeTab === 'appraisals' && <AppraisalsTab staffId={member.id} />}
      {activeTab === 'leave' && <LeaveTab staffId={member.id} />}
      {activeTab === 'login' && <LoginTab staffId={member.id} member={member} />}
    </div>
  );
}
