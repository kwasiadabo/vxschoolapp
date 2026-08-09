import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchGateLogToday, checkInStudent, checkOutStudent, fetchAuthorizedPickupPersons,
} from './api';
import { ScanIdModal } from './ScanIdModal';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { Modal } from '../../components/Modal';
import { PageCard } from '../../components/PageCard';
import { DatePicker } from '../../components/DatePicker';
import {
  ChevronIcon, GateIcon, UserCheckIcon, PersonExitIcon,
} from '../../app/AppLayout';

const EMPTY_ARRAY = [];

const STATUS_LABELS = { NOT_IN: 'Not yet in', CHECKED_IN: 'Checked in', CHECKED_OUT: 'Checked out' };
const STATUS_BADGE_CLASS = {
  NOT_IN: 'badge-status-open', CHECKED_IN: 'badge-status-active', CHECKED_OUT: 'badge-status-resolved',
};

function today() {
  return new Date().toISOString().slice(0, 10);
}

function formatTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
}

// The "who's picking this student up" picker — Father/Mother (real Parent
// ids, so a compliance report can trace back to a real record), each ACTIVE
// AuthorizedPickupPerson, "Left on their own" only when the student is
// self-dismissal-authorized (no name required, no confirm — pre-authorized),
// and a "Someone else" override that requires the same confirm-dialog
// pattern used elsewhere in this app for risky-but-sometimes-necessary
// actions (see ConfirmContext.jsx), never a silent bypass.
function CheckOutModal({
  student, onClose, onSubmit, isPending, confirm,
}) {
  const { data: authorizedPersons = EMPTY_ARRAY } = useQuery({
    queryKey: ['gate-log-authorized-persons', student?.id],
    queryFn: () => fetchAuthorizedPickupPersons(student.id),
    enabled: !!student,
  });
  const [showOverrideForm, setShowOverrideForm] = useState(false);
  const [overrideName, setOverrideName] = useState('');
  const [overrideRelationship, setOverrideRelationship] = useState('');

  if (!student) return null;

  const activePersons = authorizedPersons.filter((p) => p.status === 'ACTIVE');
  const pick = (payload) => onSubmit(student, payload);

  const submitOverride = async (e) => {
    e.preventDefault();
    if (!overrideName.trim()) return;
    const ok = await confirm({
      title: 'Not on the approved list',
      message: `${overrideName.trim()} isn't an approved pickup person for ${student.fullName}. Record this pickup anyway?`,
      confirmLabel: 'Record pickup anyway',
      tone: 'danger',
    });
    if (!ok) return;
    pick({
      type: 'OVERRIDE', override: true, byName: overrideName.trim(), byRelationship: overrideRelationship.trim() || undefined,
    });
  };

  return (
    <Modal open={!!student} onClose={onClose} title={`Check out ${student.fullName}`}>
      <div className="modal-form">
        <p className="form-field-hint">Who is picking up {student.fullName}?</p>
        <div className="row-actions" style={{ flexWrap: 'wrap' }}>
          {student.father && (
            <button type="button" disabled={isPending} onClick={() => pick({ type: 'PARENT', parentId: student.father.id })}>
              Father — {student.father.fullName}
            </button>
          )}
          {student.mother && (
            <button type="button" disabled={isPending} onClick={() => pick({ type: 'PARENT', parentId: student.mother.id })}>
              Mother — {student.mother.fullName}
            </button>
          )}
          {activePersons.map((person) => (
            <button
              key={person.id}
              type="button"
              disabled={isPending}
              onClick={() => pick({ type: 'AUTHORIZED_PERSON', authorizedPersonId: person.id })}
            >
              {person.relationship} — {person.fullName}
            </button>
          ))}
          {student.selfDismissalAuthorized && (
            <button type="button" disabled={isPending} onClick={() => pick({ type: 'SELF_DISMISSAL' })}>
              Left on their own
            </button>
          )}
        </div>

        {!showOverrideForm ? (
          <button type="button" className="button-link" onClick={() => setShowOverrideForm(true)} disabled={isPending}>
            Someone else (not on the list)
          </button>
        ) : (
          <form onSubmit={submitOverride}>
            <div className="form-field">
              <label htmlFor="checkout-override-name">Name</label>
              <input
                id="checkout-override-name"
                value={overrideName}
                onChange={(e) => setOverrideName(e.target.value)}
                disabled={isPending}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="checkout-override-relationship">Relationship (optional)</label>
              <input
                id="checkout-override-relationship"
                value={overrideRelationship}
                onChange={(e) => setOverrideRelationship(e.target.value)}
                disabled={isPending}
              />
            </div>
            <div className="modal-actions">
              <button type="button" onClick={() => setShowOverrideForm(false)} disabled={isPending}>Cancel</button>
              <button type="submit" disabled={isPending || !overrideName.trim()}>Record pickup</button>
            </div>
          </form>
        )}

        <div className="modal-actions">
          <button type="button" onClick={onClose} disabled={isPending}>Close</button>
        </div>
      </div>
    </Modal>
  );
}

export function GateLogWorkingPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [date, setDate] = useState(today());
  const [search, setSearch] = useState('');
  const [checkInTarget, setCheckInTarget] = useState(null);
  const [checkInForm, setCheckInForm] = useState({ byName: '', byRelationship: '' });
  const [checkOutTarget, setCheckOutTarget] = useState(null);
  const [scanOpen, setScanOpen] = useState(false);

  const queryKey = ['gate-log-today', date];
  const { data: students = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey,
    queryFn: () => fetchGateLogToday({ date }),
  });

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return students;
    return students.filter((s) => s.fullName.toLowerCase().includes(query) || s.studentNumber.toLowerCase().includes(query));
  }, [students, search]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey });

  const checkInMutation = useMutation({
    mutationFn: checkInStudent,
    onSuccess: () => {
      invalidate();
      toast.success('Checked in.');
      setCheckInTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to check in.')),
  });

  const checkOutMutation = useMutation({
    mutationFn: checkOutStudent,
    onSuccess: () => {
      invalidate();
      toast.success('Checked out.');
      setCheckOutTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to check out.')),
  });

  const openCheckIn = (student) => {
    setCheckInTarget(student);
    setCheckInForm({ byName: '', byRelationship: '' });
  };

  const submitCheckIn = (e) => {
    e.preventDefault();
    checkInMutation.mutate({
      studentId: checkInTarget.id,
      date,
      byName: checkInForm.byName.trim() || undefined,
      byRelationship: checkInForm.byRelationship.trim() || undefined,
    });
  };

  const submitCheckOut = (student, payload) => {
    checkOutMutation.mutate({
      studentId: student.id, date, ...payload,
    });
  };

  // The scanned QR always resolves to *today's* gate status (the server has
  // no notion of "scan for a past date") — routes straight into the same
  // check-in/check-out UI a manual row click would, since verify-scan
  // returns the identical row shape getStudentsWithGateStatus does.
  const handleScanned = (student) => {
    setScanOpen(false);
    if (student.status === 'NOT_IN') {
      openCheckIn(student);
    } else if (student.status === 'CHECKED_IN') {
      setCheckOutTarget(student);
    } else {
      toast.info(`${student.fullName} has already been checked out today.`);
    }
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><GateIcon /></span>
        <div className="page-header-text">
          <h2>Gate Check-In / Check-Out</h2>
          <p className="page-subhead">
            Record every student arriving at and leaving school — who dropped them off, and who picked them up. A
            student authorized for self-dismissal can be checked out with no adult named; anyone else must be a
            registered parent, an approved pickup person, or a confirmed exception.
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
          <div className="fee-amount-scope-row">
            <div className="form-field">
              <label htmlFor="gate-log-date">Date</label>
              <DatePicker id="gate-log-date" value={date} onChange={(e) => setDate(e.target.value)} max={today()} />
            </div>
            <div className="form-field">
              <label htmlFor="gate-log-search">Search</label>
              <input
                id="gate-log-search"
                className="filter-search"
                placeholder="Search by student name or number"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="row-actions">
            <button
              type="button"
              className="scan-id-btn"
              onClick={() => setScanOpen(true)}
              disabled={date !== today()}
              title={date !== today() ? 'Scanning only works for today' : undefined}
            >
              Scan ID
            </button>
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
                    <th>Student</th>
                    <th>Student #</th>
                    <th>Status</th>
                    <th>Checked in</th>
                    <th>Checked out</th>
                    <th>Picked up by</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((student, index) => (
                    <tr key={student.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{student.fullName}</td>
                      <td className="cell-muted">{student.studentNumber}</td>
                      <td>
                        <span className={`badge ${STATUS_BADGE_CLASS[student.status]}`}>{STATUS_LABELS[student.status]}</span>
                      </td>
                      <td className="cell-muted">{formatTime(student.checkedInAt)}</td>
                      <td className="cell-muted">{formatTime(student.checkedOutAt)}</td>
                      <td className="cell-muted">
                        {student.checkedOutByName
                          || (student.status === 'CHECKED_OUT' ? 'Left on their own' : '—')}
                        {student.wasUnauthorizedPickup && (
                          <span className="badge badge-status-open" style={{ marginLeft: 6 }}>Unlisted</span>
                        )}
                      </td>
                      <td>
                        <div className="row-actions">
                          {student.status === 'NOT_IN' && (
                            <button type="button" className="gate-log-checkin-btn" onClick={() => openCheckIn(student)}>
                              <UserCheckIcon />
                              Check in
                            </button>
                          )}
                          {student.status === 'CHECKED_IN' && (
                            <button type="button" className="gate-log-checkout-btn" onClick={() => setCheckOutTarget(student)}>
                              <PersonExitIcon />
                              Check out
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredStudents.length === 0 && (
                    <tr>
                      <td colSpan={8} className="cell-muted">No students match this search.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <Modal open={!!checkInTarget} onClose={() => setCheckInTarget(null)} title={`Check in ${checkInTarget?.fullName || ''}`}>
        <form className="modal-form" onSubmit={submitCheckIn}>
          <div className="form-field">
            <label htmlFor="check-in-by-name">Dropped off by (optional)</label>
            <input
              id="check-in-by-name"
              value={checkInForm.byName}
              onChange={(e) => setCheckInForm((prev) => ({ ...prev, byName: e.target.value }))}
              disabled={checkInMutation.isPending}
            />
          </div>
          <div className="form-field">
            <label htmlFor="check-in-by-relationship">Relationship (optional)</label>
            <input
              id="check-in-by-relationship"
              value={checkInForm.byRelationship}
              onChange={(e) => setCheckInForm((prev) => ({ ...prev, byRelationship: e.target.value }))}
              disabled={checkInMutation.isPending}
              placeholder="e.g. Mother, Uncle, Driver"
            />
          </div>
          <div className="modal-actions">
            <button type="button" onClick={() => setCheckInTarget(null)} disabled={checkInMutation.isPending}>Cancel</button>
            <button type="submit" disabled={checkInMutation.isPending}>
              {checkInMutation.isPending ? 'Checking in…' : 'Check in'}
            </button>
          </div>
        </form>
      </Modal>

      <CheckOutModal
        student={checkOutTarget}
        onClose={() => setCheckOutTarget(null)}
        onSubmit={submitCheckOut}
        isPending={checkOutMutation.isPending}
        confirm={confirm}
      />

      <ScanIdModal open={scanOpen} onClose={() => setScanOpen(false)} onScanned={handleScanned} />
    </div>
  );
}
