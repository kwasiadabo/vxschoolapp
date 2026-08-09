import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchStudents, setStudentStatus } from './api';
import { formatDate } from '../../lib/formatDate';
import { Modal } from '../../components/Modal';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { RepeatIcon, TransferIcon, ChevronIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const STATUS_LABELS = {
  TRANSFERRED: 'Transferred',
  WITHDRAWN: 'Withdrawn',
  GRADUATED: 'Graduated',
};

const emptyStatusForm = { status: 'TRANSFERRED', statusDate: '', statusNote: '' };

function classLabel(assignment) {
  if (!assignment?.Class) return '—';
  return assignment.Class.Level ? `${assignment.Class.name} (${assignment.Class.Level.name})` : assignment.Class.name;
}

export function TransferWithdrawalPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusStudent, setStatusStudent] = useState(null);
  const [statusForm, setStatusForm] = useState(emptyStatusForm);

  const { data: students = [], isLoading } = useQuery({
    queryKey: ['students'],
    queryFn: () => fetchStudents(),
  });

  const activeStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return students.filter((s) => {
      if (s.status !== 'ACTIVE') return false;
      if (query) return s.fullName.toLowerCase().includes(query) || s.studentNumber.toLowerCase().includes(query);
      return true;
    });
  }, [students, search]);

  const inactiveStudents = useMemo(() => students.filter((s) => s.status !== 'ACTIVE'), [students]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['students'] });

  const statusMutation = useMutation({
    mutationFn: ({ studentId, payload }) => setStudentStatus(studentId, payload),
    onSuccess: (_, variables) => {
      invalidate();
      setStatusStudent(null);
      toast.success(
        variables.payload.status === 'ACTIVE'
          ? 'Student reactivated.'
          : `Student marked as ${STATUS_LABELS[variables.payload.status].toLowerCase()}.`,
      );
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to update student status.'));
    },
  });

  const openStatusModal = (student) => {
    setStatusForm(emptyStatusForm);
    setStatusStudent(student);
  };

  const handleReactivate = async (student) => {
    const ok = await confirm({
      title: 'Reactivate this student?',
      message: `Reactivate ${student.fullName}?`,
      confirmLabel: 'Reactivate',
    });
    if (!ok) return;
    statusMutation.mutate({ studentId: student.id, payload: { status: 'ACTIVE' } });
  };

  const handleSubmitStatus = (e) => {
    e.preventDefault();
    statusMutation.mutate({ studentId: statusStudent.id, payload: statusForm });
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><TransferIcon /></span>
        <div className="page-header-text">
          <h2>Transfer / Withdrawal</h2>
          <p className="page-subhead">
            Mark a student as transferred, withdrawn, or graduated, and reactivate one who returns. Inactive
            students stay on record below but drop off active class rosters.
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
        <input
          className="table-search"
          placeholder="Search active students by name or student #"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>#</th><th>Student #</th><th>Name</th><th>Class</th><th></th></tr>
            </thead>
            <tbody>
              {activeStudents.map((student, index) => (
                <tr key={student.id}>
                  <td className="cell-muted">{index + 1}</td>
                  <td className="cell-muted">{student.studentNumber}</td>
                  <td>{student.fullName}</td>
                  <td className="cell-muted">{classLabel(student.currentClassAssignment)}</td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="row-icon-btn row-icon-btn-transfer row-icon-btn-wide"
                        onClick={() => openStatusModal(student)}
                        aria-label={`Change status for ${student.fullName}`}
                        title="Change status"
                      >
                        <TransferIcon />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {activeStudents.length === 0 && (
                <tr><td colSpan={5} className="cell-muted">No active students match this search.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <h3>Inactive students</h3>
      <div className="table-scroll">
        <table>
          <thead>
            <tr><th>#</th><th>Student #</th><th>Name</th><th>Class</th><th>Status</th><th>Date</th><th>Note</th><th></th></tr>
          </thead>
          <tbody>
            {inactiveStudents.map((student, index) => (
              <tr key={student.id}>
                <td className="cell-muted">{index + 1}</td>
                <td className="cell-muted">{student.studentNumber}</td>
                <td>{student.fullName}</td>
                <td className="cell-muted">{classLabel(student.currentClassAssignment)}</td>
                <td><span className={`badge badge-status-${student.status.toLowerCase()}`}>{STATUS_LABELS[student.status]}</span></td>
                <td className="cell-muted">{student.statusDate ? formatDate(student.statusDate) : '—'}</td>
                <td className="cell-muted">{student.statusNote || '—'}</td>
                <td>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="row-icon-btn row-icon-btn-reactivate"
                      onClick={() => handleReactivate(student)}
                      aria-label={`Reactivate ${student.fullName}`}
                      title="Reactivate"
                    >
                      <RepeatIcon />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {inactiveStudents.length === 0 && (
              <tr><td colSpan={8} className="cell-muted">No transferred, withdrawn, or graduated students.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={statusStudent !== null} onClose={() => setStatusStudent(null)} title="Change status">
        {statusStudent && (
          <form className="modal-form" onSubmit={handleSubmitStatus}>
            <p>{statusStudent.fullName} ({statusStudent.studentNumber})</p>
            <div className="form-field">
              <label htmlFor="status-value">New status</label>
              <select
                id="status-value"
                value={statusForm.status}
                onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })}
                disabled={statusMutation.isPending}
              >
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="status-date">Effective date</label>
              <DatePicker
                id="status-date"
                value={statusForm.statusDate}
                onChange={(e) => setStatusForm({ ...statusForm, statusDate: e.target.value })}
                disabled={statusMutation.isPending}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="status-note">Note (optional)</label>
              <input
                id="status-note"
                value={statusForm.statusNote}
                onChange={(e) => setStatusForm({ ...statusForm, statusNote: e.target.value })}
                disabled={statusMutation.isPending}
              />
            </div>
            <div className="modal-actions">
              <button type="button" onClick={() => setStatusStudent(null)} disabled={statusMutation.isPending}>Cancel</button>
              <button type="submit" disabled={statusMutation.isPending}>Save</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
