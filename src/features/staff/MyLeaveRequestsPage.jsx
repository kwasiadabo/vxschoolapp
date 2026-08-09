import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchMyLeaveRequests, createMyLeaveRequest } from './api';
import { formatDate } from '../../lib/formatDate';
import { Modal } from '../../components/Modal';
import { DatePicker } from '../../components/DatePicker';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { ChevronIcon, CalendarIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];
const today = () => new Date().toISOString().slice(0, 10);

const REQUEST_TYPE_LABELS = { LEAVE: 'Leave of absence', DUTY_EXCUSE: 'Excuse from duty' };
const LEAVE_TYPE_LABELS = {
  ANNUAL: 'Annual', SICK: 'Sick', MATERNITY: 'Maternity', PATERNITY: 'Paternity',
  PERSONAL: 'Personal', UNPAID: 'Unpaid', OTHER: 'Other',
};
const STATUS_LABELS = { PENDING: 'Pending', APPROVED: 'Approved', DENIED: 'Denied' };

const emptyForm = {
  requestType: 'LEAVE', leaveType: 'ANNUAL', startDate: today(), endDate: today(), reason: '',
};

// Self-service leave/duty-excuse requests — visible to any logged-in staff
// member, same "ownership not role" access model as MyPayslipsPage. Requests
// land as PENDING; admin/HR approves or denies from the staff profile's
// Leave tab (see staff/StaffProfilePage.jsx).
export function MyLeaveRequestsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: requests = EMPTY_ARRAY, isLoading, isError, error } = useQuery({
    queryKey: ['my-leave-requests'],
    queryFn: fetchMyLeaveRequests,
  });

  const createMutation = useMutation({
    mutationFn: (payload) => createMyLeaveRequest(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-leave-requests'] });
      toast.success('Request submitted.');
      setModalOpen(false);
      setForm(emptyForm);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to submit request.')),
  });

  const openModal = () => {
    setForm(emptyForm);
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    createMutation.mutate({
      requestType: form.requestType,
      leaveType: form.requestType === 'LEAVE' ? form.leaveType : undefined,
      startDate: form.startDate,
      endDate: form.endDate,
      reason: form.reason.trim(),
    });
  };

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><CalendarIcon /></span>
        <div className="page-header-text">
          <h2>My Leave &amp; Duty-Excuse Requests</h2>
          <p className="page-subhead">
            Request time away from work or ask to be excused from a specific duty. Submitted requests go to your
            head teacher/admin for approval.
          </p>
        </div>
        <div className="page-header-actions">
          <button type="button" onClick={openModal}>New request</button>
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
        <PageCard.Body flush>
          {isLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : isError ? (
            <p className="form-error" style={{ padding: '24px' }}>
              {getErrorMessage(error, 'Failed to load your requests.')}
            </p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th><th>Type</th><th>Dates</th><th>Reason</th><th>Status</th><th>Decision notes</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((r, index) => (
                    <tr key={r.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>
                        {REQUEST_TYPE_LABELS[r.requestType]}
                        {r.leaveType && <span className="cell-muted"> — {LEAVE_TYPE_LABELS[r.leaveType]}</span>}
                      </td>
                      <td className="cell-muted">
                        {r.startDate === r.endDate ? formatDate(r.startDate) : `${formatDate(r.startDate)} – ${formatDate(r.endDate)}`}
                      </td>
                      <td>{r.reason}</td>
                      <td><span className={`badge badge-status-${r.status.toLowerCase()}`}>{STATUS_LABELS[r.status]}</span></td>
                      <td className="cell-muted">{r.decisionNotes || '—'}</td>
                    </tr>
                  ))}
                  {requests.length === 0 && (
                    <tr><td colSpan={6} className="cell-muted">No requests yet — use "New request" above.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New request">
        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="leave-request-type">Request type</label>
            <select
              id="leave-request-type"
              value={form.requestType}
              onChange={(e) => setForm({ ...form, requestType: e.target.value })}
              disabled={createMutation.isPending}
            >
              {Object.entries(REQUEST_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          {form.requestType === 'LEAVE' && (
            <div className="form-field">
              <label htmlFor="leave-type">Leave type</label>
              <select
                id="leave-type"
                value={form.leaveType}
                onChange={(e) => setForm({ ...form, leaveType: e.target.value })}
                disabled={createMutation.isPending}
              >
                {Object.entries(LEAVE_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
          )}
          <div className="form-field">
            <label htmlFor="leave-start-date">{form.requestType === 'LEAVE' ? 'Start date' : 'Duty date'}</label>
            <DatePicker
              id="leave-start-date"
              value={form.startDate}
              onChange={(e) => {
                const startDate = e.target.value;
                setForm((prev) => ({ ...prev, startDate, endDate: prev.requestType === 'DUTY_EXCUSE' ? startDate : prev.endDate }));
              }}
              disabled={createMutation.isPending}
              required
            />
          </div>
          {form.requestType === 'LEAVE' && (
            <div className="form-field">
              <label htmlFor="leave-end-date">End date</label>
              <DatePicker
                id="leave-end-date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                disabled={createMutation.isPending}
                required
              />
            </div>
          )}
          <div className="form-field form-field-span-2">
            <label htmlFor="leave-reason">Reason</label>
            <textarea
              id="leave-reason"
              rows={3}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              disabled={createMutation.isPending}
              required
            />
          </div>
          <div className="modal-actions">
            <button type="button" onClick={() => setModalOpen(false)} disabled={createMutation.isPending}>Cancel</button>
            <button type="submit" disabled={createMutation.isPending || !form.reason.trim()}>
              {createMutation.isPending ? 'Submitting…' : 'Submit request'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
