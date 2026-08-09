import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchUpcomingBirthdays, sendBirthdayMessage } from './api';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { Modal } from '../../components/Modal';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { SendIcon, BirthdayIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const emptyFilters = { search: '', className: 'all', days: 30 };

function dueBadge(daysUntil) {
  if (daysUntil === 0) return <span className="badge badge-status-active">Today!</span>;
  if (daysUntil === 1) return <span className="badge">Tomorrow</span>;
  return <span className="badge">In {daysUntil} days</span>;
}

function defaultMessage(student, schoolName) {
  const firstName = student.fullName.split(' ')[0];
  return `Dear parent, we'd like to wish ${firstName} a very happy birthday${student.nextBirthday.turningAge ? ` as ${firstName} turns ${student.nextBirthday.turningAge}` : ''}! Warm wishes from all of us at ${schoolName}.`;
}

export function UpcomingBirthdaysPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState(emptyFilters);
  const [messageStudent, setMessageStudent] = useState(null);
  const [smsRequested, setSmsRequested] = useState(true);
  const [emailRequested, setEmailRequested] = useState(true);
  const [message, setMessage] = useState('');

  const { data: students = [], isLoading } = useQuery({
    queryKey: ['upcoming-birthdays', filters.days],
    queryFn: () => fetchUpcomingBirthdays(filters.days),
  });

  const classOptions = useMemo(() => (
    [...new Set(students.map((s) => s.className).filter(Boolean))].sort()
  ), [students]);

  const filteredStudents = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return students.filter((student) => {
      if (query) {
        const matchesName = student.fullName.toLowerCase().includes(query);
        const matchesAdmission = student.studentNumber.toLowerCase().includes(query);
        if (!matchesName && !matchesAdmission) return false;
      }
      if (filters.className !== 'all' && student.className !== filters.className) return false;
      return true;
    });
  }, [students, filters]);

  const hasActiveFilters = filters.search || filters.className !== 'all' || filters.days !== 30;

  const openMessageModal = (student) => {
    setMessageStudent(student);
    setSmsRequested(true);
    setEmailRequested(true);
    setMessage(defaultMessage(student, user?.schoolName || 'the school'));
  };

  const sendMutation = useMutation({
    mutationFn: () => sendBirthdayMessage(messageStudent.id, { message, smsRequested, emailRequested }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['upcoming-birthdays'] });
      toast.success(`Birthday message sent to ${messageStudent.fullName}'s parent(s).`);
      setMessageStudent(null);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to send birthday message.')),
  });

  const canSend = message.trim() && (smsRequested || emailRequested);

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><BirthdayIcon /></span>
        <div className="page-header-text">
          <h2>Upcoming Birthdays</h2>
          <p className="page-subhead">
            Students with an upcoming birthday. Send a birthday message from here by SMS, email, or both — it goes
            straight to the parent.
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
            <input
              className="table-search"
              placeholder="Search by name or student #"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            />
            <select className="class-level-select" value={filters.className} onChange={(e) => setFilters({ ...filters, className: e.target.value })}>
              <option value="all">All classes</option>
              {classOptions.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
            <select value={filters.days} onChange={(e) => setFilters({ ...filters, days: Number(e.target.value) })}>
              <option value={7}>Next 7 days</option>
              <option value={14}>Next 14 days</option>
              <option value={30}>Next 30 days</option>
              <option value={60}>Next 60 days</option>
              <option value={90}>Next 90 days</option>
            </select>
            {hasActiveFilters && (
              <button type="button" onClick={() => setFilters(emptyFilters)}>Clear filters</button>
            )}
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
                    <th></th>
                    <th>Student #</th>
                    <th>Name</th>
                    <th>Class</th>
                    <th>Date of birth</th>
                    <th>Next birthday</th>
                    <th>Message</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((student, index) => (
                    <tr key={student.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>
                        <span className="avatar avatar-sm">
                          {student.photoUrl ? <img src={student.photoUrl} alt="" /> : student.fullName.charAt(0)}
                        </span>
                      </td>
                      <td className="cell-muted">{student.studentNumber}</td>
                      <td>{student.fullName}</td>
                      <td>{student.className || '—'}</td>
                      <td className="cell-muted">{formatDate(student.dateOfBirth)}</td>
                      <td>
                        {formatDate(student.nextBirthday.date)} · {dueBadge(student.nextBirthday.daysUntil)}
                        {student.nextBirthday.turningAge && (
                          <span className="cell-muted"> (turning {student.nextBirthday.turningAge})</span>
                        )}
                      </td>
                      <td>
                        {student.messageSentAt ? (
                          <span className="badge badge-status-active" title={formatDateTime(student.messageSentAt)}>
                            ✓ Sent
                          </span>
                        ) : (
                          <span className="cell-muted">Not sent</span>
                        )}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-assign"
                            onClick={() => openMessageModal(student)}
                            aria-label={student.messageSentAt ? `Send birthday message again to ${student.fullName}'s parent` : `Message ${student.fullName}'s parent`}
                            title={student.messageSentAt ? 'Send again' : 'Message parent'}
                          >
                            <SendIcon />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredStudents.length === 0 && (
                    <tr>
                      <td colSpan={9} className="cell-muted">
                        {students.length === 0 ? `No birthdays in the next ${filters.days} days.` : 'No students match these filters.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <Modal
        open={messageStudent !== null}
        onClose={() => setMessageStudent(null)}
        title={messageStudent ? `Message ${messageStudent.fullName}'s parent(s)` : ''}
      >
        {messageStudent && (
          <div className="modal-form">
            {messageStudent.messageSentAt && (
              <p className="dashboard-subhead">
                A birthday message was already sent to this parent on {formatDateTime(messageStudent.messageSentAt)}.
              </p>
            )}
            <div className="form-field">
              <label>Channels</label>
              <div className="checkbox-row">
                <label>
                  <input type="checkbox" checked={smsRequested} onChange={(e) => setSmsRequested(e.target.checked)} /> SMS
                </label>
                <label>
                  <input type="checkbox" checked={emailRequested} onChange={(e) => setEmailRequested(e.target.checked)} /> Email
                </label>
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="birthday-message">Message</label>
              <textarea
                id="birthday-message"
                rows={6}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>
            <div className="modal-actions">
              <button type="button" onClick={() => setMessageStudent(null)} disabled={sendMutation.isPending}>
                Cancel
              </button>
              <button type="button" onClick={() => sendMutation.mutate()} disabled={!canSend || sendMutation.isPending}>
                {sendMutation.isPending ? 'Sending…' : 'Send'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
