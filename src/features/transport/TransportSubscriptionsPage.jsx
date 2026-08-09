import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchStudentTransport, assignStudentTransport, withdrawStudentTransport, deleteStudentTransport, fetchVehicles, fetchRoutes,
} from './api';
import { fetchStudents } from '../students/api';
import { fetchClasses } from '../academic/api';
import { SearchableSelect } from '../../components/SearchableSelect';
import { MultiSelect } from '../../components/MultiSelect';
import { SelectedList } from '../../components/SelectedList';
import { NewTransportPaymentModal } from './NewTransportPaymentModal';
import { formatDate } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { CashIcon, PersonExitIcon, TrashIcon, RepeatIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];
const today = () => new Date().toISOString().slice(0, 10);
const emptyForm = {
  studentIds: [], vehicleId: '', pickupPointId: '', startDate: today(), notes: '', billingCycle: 'TERMLY',
};
const STATUS_BADGE_CLASS = {
  PENDING_PAYMENT: 'badge-status-open', ENROLLED: 'badge-status-active', WITHDRAWN: 'badge-status-withdrawn',
};
const STATUS_LABELS = {
  PENDING_PAYMENT: 'Awaiting payment', ENROLLED: 'Subscribed', WITHDRAWN: 'Withdrawn',
};

export function TransportSubscriptionsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [form, setForm] = useState(emptyForm);
  const [statusFilter, setStatusFilter] = useState('all');
  const [vehicleFilter, setVehicleFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [studentClassFilter, setStudentClassFilter] = useState('all');
  const [paymentQueue, setPaymentQueue] = useState(EMPTY_ARRAY);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);

  const { data: roster = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['student-transport'],
    queryFn: () => fetchStudentTransport(),
  });
  const { data: vehicles = EMPTY_ARRAY } = useQuery({ queryKey: ['vehicles'], queryFn: fetchVehicles });
  const { data: students = EMPTY_ARRAY } = useQuery({ queryKey: ['students', 'ACTIVE'], queryFn: () => fetchStudents('ACTIVE') });
  const { data: routes = EMPTY_ARRAY } = useQuery({ queryKey: ['transport-routes'], queryFn: () => fetchRoutes() });
  const { data: classes = EMPTY_ARRAY } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });

  // Keyed by studentId, one entry per student with an active (non-WITHDRAWN)
  // subscription — used to flag "already on a bus" before submitting, so a
  // bulk assign doesn't silently move someone off a vehicle they're already
  // riding (or already paying for) without the admin noticing.
  const activeSubscriptionByStudentId = new Map(
    roster.filter((r) => r.status !== 'WITHDRAWN').map((r) => [r.studentId, r]),
  );
  const studentNameById = new Map(students.map((s) => [s.id, s.fullName]));

  const studentOptions = students.map((s) => {
    const className = s.currentClassAssignment?.Class?.name;
    const levelName = s.currentClassAssignment?.Class?.Level?.name;
    const classLabel = className ? ` — ${[className, levelName].filter(Boolean).join(', ')}` : '';
    const existing = activeSubscriptionByStudentId.get(s.id);
    const subscriptionNote = existing
      ? ` · already ${existing.status === 'ENROLLED' ? 'subscribed to' : 'awaiting payment on'} ${existing.Vehicle?.name || 'a vehicle'}`
      : '';
    return {
      value: s.id,
      label: `${s.fullName} (${s.studentNumber})${classLabel}${subscriptionNote}`,
      classId: s.currentClassAssignment?.Class?.id || null,
    };
  });
  // Narrowed to the chosen class for easier picking, but a student already
  // checked stays in the list even after switching the class filter — the
  // filter is just a browsing aid, not a way to silently drop selections.
  const studentOptionsForAssign = studentClassFilter === 'all'
    ? studentOptions
    : studentOptions.filter((o) => o.classId === studentClassFilter || form.studentIds.includes(o.value));
  const classOptions = classes.map((c) => ({
    value: c.id,
    label: c.Level ? `${c.name} (${c.Level.name})` : c.name,
  }));
  const studentOptionsById = new Map(studentOptions.map((o) => [o.value, o]));
  const selectedStudents = form.studentIds.map((id) => studentOptionsById.get(id)).filter(Boolean);
  const removeSelectedStudent = (id) => setForm({ ...form, studentIds: form.studentIds.filter((v) => v !== id) });
  const clearSelectedStudents = () => setForm({ ...form, studentIds: [] });

  const activeVehicles = vehicles.filter((v) => v.status === 'ACTIVE');
  const vehicleOptions = activeVehicles.map((v) => ({
    value: v.id,
    label: `${v.name} (${v.enrolledCount}/${v.capacity} seats)`,
  }));

  // Every pickup point across every route on the selected vehicle — usually
  // one route, but a vehicle can run more than one.
  const pickupPointOptions = routes
    .filter((r) => r.vehicleId === form.vehicleId)
    .flatMap((r) => r.PickupPoints || [])
    .sort((a, b) => a.sequenceOrder - b.sequenceOrder)
    .map((p) => ({ value: p.id, label: `${p.name} — ${p.scheduledTime}` }));

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['student-transport'] });
    queryClient.invalidateQueries({ queryKey: ['vehicles'] });
  };

  // Assigns each checked student in turn (not in parallel) so the vehicle's
  // capacity check in assignStudentTransport sees every prior assignment in
  // this batch before deciding the next one still fits. Collects which of
  // them actually landed on PENDING_PAYMENT (a fresh charge) rather than
  // ENROLLED (a same-vehicle detail edit) — only the former need a payment
  // taken right after.
  const assignMutation = useMutation({
    mutationFn: async ({ studentIds, ...payload }) => {
      const result = {
        succeeded: 0, failed: 0, firstError: null, pendingStudentIds: [],
      };
      for (const studentId of studentIds) {
        try {
          // eslint-disable-next-line no-await-in-loop
          const record = await assignStudentTransport({ studentId, ...payload });
          result.succeeded += 1;
          if (record.status === 'PENDING_PAYMENT') result.pendingStudentIds.push(studentId);
        } catch (err) {
          result.failed += 1;
          if (!result.firstError) result.firstError = getErrorMessage(err, 'Failed to assign student.');
        }
      }
      return result;
    },
    onSuccess: (result) => {
      invalidate();
      if (result.failed === 0) {
        setForm(emptyForm);
        toast.success(`Subscribed ${result.succeeded} student${result.succeeded === 1 ? '' : 's'}.`);
      } else {
        toast.error(`Subscribed ${result.succeeded}, failed ${result.failed}: ${result.firstError}`);
      }
      // Straight into collecting payment for whichever ones need it — a
      // subscription doesn't count as confirmed until it's paid.
      if (result.pendingStudentIds.length > 0) {
        setPaymentQueue(result.pendingStudentIds);
        setPaymentModalOpen(true);
      }
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to assign students.')),
  });

  const withdrawMutation = useMutation({
    mutationFn: withdrawStudentTransport,
    onSuccess: () => {
      invalidate();
      toast.success('Student withdrawn from transport.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to withdraw student.')),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteStudentTransport,
    onSuccess: () => {
      invalidate();
      toast.success('Record removed.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to remove record.')),
  });

  const handleAssign = async (e) => {
    e.preventDefault();
    if (form.studentIds.length === 0 || !form.vehicleId || !form.startDate) return;

    // Already on a different vehicle — moving them starts a fresh payment
    // cycle (a new confirming invoice, even if the old one was already
    // paid), so make sure that's intentional before it happens.
    const alreadyElsewhere = form.studentIds
      .map((id) => activeSubscriptionByStudentId.get(id))
      .filter((existing) => existing && existing.vehicleId !== form.vehicleId);

    if (alreadyElsewhere.length > 0) {
      const names = alreadyElsewhere.map((r) => studentNameById.get(r.studentId) || 'Unknown student').join(', ');
      const ok = await confirm({
        title: 'Move already-subscribed students?',
        message: `${names} ${alreadyElsewhere.length === 1 ? 'is' : 'are'} already subscribed to a different vehicle. `
          + `Continuing will move ${alreadyElsewhere.length === 1 ? 'them' : 'each of them'} and start a new payment `
          + 'cycle. Continue?',
        confirmLabel: 'Move and continue',
        tone: 'danger',
      });
      if (!ok) return;
    }

    assignMutation.mutate({
      studentIds: form.studentIds,
      vehicleId: form.vehicleId,
      pickupPointId: form.pickupPointId || undefined,
      startDate: form.startDate,
      notes: form.notes.trim() || undefined,
      billingCycle: form.billingCycle,
    });
  };

  const handleWithdraw = async (record) => {
    const ok = await confirm({
      title: 'Withdraw from transport?',
      message: `Withdraw ${record.Student?.fullName} from ${record.Vehicle?.name}? They can be reassigned later.`,
      confirmLabel: 'Withdraw',
      tone: 'danger',
    });
    if (!ok) return;
    withdrawMutation.mutate(record.id);
  };

  const handleTakePayment = (record) => {
    setPaymentQueue([record.studentId]);
    setPaymentModalOpen(true);
  };

  const handleDelete = async (record) => {
    const ok = await confirm({
      title: 'Remove this record?',
      message: `Permanently remove the transport record for ${record.Student?.fullName}?`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(record.id);
  };

  const filteredRoster = useMemo(() => {
    let list = roster;
    if (statusFilter !== 'all') list = list.filter((r) => r.status === statusFilter);
    if (vehicleFilter !== 'all') list = list.filter((r) => r.vehicleId === vehicleFilter);
    const query = search.trim().toLowerCase();
    if (query) {
      list = list.filter((r) => (r.Student?.fullName || '').toLowerCase().includes(query) || (r.Student?.studentNumber || '').toLowerCase().includes(query));
    }
    return list;
  }, [roster, statusFilter, vehicleFilter, search]);

  const enrolledCount = roster.filter((r) => r.status === 'ENROLLED').length;
  const pendingCount = roster.filter((r) => r.status === 'PENDING_PAYMENT').length;
  const withdrawnCount = roster.filter((r) => r.status === 'WITHDRAWN').length;
  const noPickupPointCount = roster.filter((r) => r.status === 'ENROLLED' && !r.PickupPoint).length;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><RepeatIcon /></span>
        <div className="page-header-text">
          <h2>Transport Subscriptions</h2>
          <p className="page-subhead">
            Check one or more students and subscribe them all to a bus or van set up under Vehicles. A new subscription
            starts <strong>Awaiting payment</strong> — right after assigning, you'll go straight into taking payment for
            it; the status only becomes <strong>Subscribed</strong>, holding a seat and appearing on the roster, once
            that's paid in full. Assigning a student already subscribed moves them instead of creating a duplicate. To
            see who's actually riding, use <strong>Transport → Roster</strong>. Withdrawing a student here frees up
            their seat for someone else.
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

      <div className="report-summary-grid">
        <div className="report-stat">
          <span className="report-stat-label">Subscribed</span>
          <span className="report-stat-value">{enrolledCount}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Awaiting payment</span>
          <span className="report-stat-value">{pendingCount}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Withdrawn</span>
          <span className="report-stat-value">{withdrawnCount}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Subscribed with no pickup point</span>
          <span className="report-stat-value">{noPickupPointCount}</span>
        </div>
      </div>

      <PageCard>
        <form onSubmit={handleAssign}>
          <PageCard.Body className="modal-form-grid">
            <div className="form-field">
              <label htmlFor="transport-student-class-filter">Filter students by class</label>
              <select
                id="transport-student-class-filter"
                value={studentClassFilter}
                onChange={(e) => setStudentClassFilter(e.target.value)}
                disabled={assignMutation.isPending}
              >
                <option value="all">All classes</option>
                {classOptions.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label id="transport-students-label">Students</label>
              <MultiSelect
                options={studentOptionsForAssign}
                values={form.studentIds}
                onChange={(ids) => setForm({ ...form, studentIds: ids })}
                placeholder="Select students"
                disabled={assignMutation.isPending}
                ariaLabelledBy="transport-students-label"
                searchable
              />
            </div>
            <div className="form-field form-field-span-2">
              <SelectedList
                title="Selected students"
                items={selectedStudents}
                onRemove={removeSelectedStudent}
                onClearAll={clearSelectedStudents}
                emptyText="No students checked yet — use the field above to select some."
              />
            </div>
            <div className="form-field">
              <label id="transport-vehicle-label">Vehicle</label>
              <SearchableSelect
                options={vehicleOptions}
                value={form.vehicleId}
                onChange={(id) => setForm({ ...form, vehicleId: id, pickupPointId: '' })}
                placeholder="Select vehicle"
                disabled={assignMutation.isPending}
                ariaLabelledBy="transport-vehicle-label"
              />
            </div>
            <div className="form-field">
              <label htmlFor="transport-pickup-point">Pickup point (optional)</label>
              <select
                id="transport-pickup-point"
                value={form.pickupPointId}
                onChange={(e) => setForm({ ...form, pickupPointId: e.target.value })}
                disabled={assignMutation.isPending || !form.vehicleId}
              >
                <option value="">No pickup point set</option>
                {pickupPointOptions.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="transport-billing-cycle">Billing cycle</label>
              <select
                id="transport-billing-cycle"
                value={form.billingCycle}
                onChange={(e) => setForm({ ...form, billingCycle: e.target.value })}
                disabled={assignMutation.isPending}
              >
                <option value="TERMLY">Termly</option>
                <option value="MONTHLY">Monthly</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="transport-start-date">Start date</label>
              <DatePicker
                id="transport-start-date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                disabled={assignMutation.isPending}
                required
              />
            </div>
            <div className="form-field form-field-span-2">
              <label htmlFor="transport-notes">Notes (optional)</label>
              <input
                id="transport-notes"
                placeholder="e.g. Picked up by guardian on Fridays"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                disabled={assignMutation.isPending}
              />
            </div>
          </PageCard.Body>
          <PageCard.Footer>
            <div className="modal-actions">
              <button type="submit" disabled={assignMutation.isPending || form.studentIds.length === 0 || !form.vehicleId || !form.startDate}>
                {assignMutation.isPending
                  ? 'Assigning…'
                  : form.studentIds.length > 1
                    ? `Assign ${form.studentIds.length} students to vehicle`
                    : 'Assign to vehicle'}
              </button>
            </div>
          </PageCard.Footer>
        </form>
      </PageCard>

      <PageCard>
        <PageCard.Header>
          <div className="fee-amount-scope-row">
            <div className="form-field">
              <label htmlFor="transport-search">Search</label>
              <input
                id="transport-search"
                className="filter-search"
                placeholder="Search by student name or number"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="transport-vehicle-filter">Vehicle</label>
              <select id="transport-vehicle-filter" value={vehicleFilter} onChange={(e) => setVehicleFilter(e.target.value)}>
                <option value="all">All vehicles</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="transport-status-filter">Status</label>
              <select id="transport-status-filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">All statuses</option>
                <option value="PENDING_PAYMENT">Awaiting payment</option>
                <option value="ENROLLED">Subscribed</option>
                <option value="WITHDRAWN">Withdrawn</option>
              </select>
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
                    <th>#</th><th>Student</th><th>Student #</th><th>Vehicle</th><th>Pickup point</th><th>Status</th>
                    <th>Billing cycle</th><th>Start</th><th>End</th><th>Notes</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRoster.map((record, index) => (
                    <tr key={record.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{record.Student?.fullName || '—'}</td>
                      <td className="cell-muted">{record.Student?.studentNumber || '—'}</td>
                      <td>{record.Vehicle?.name || '—'}</td>
                      <td className="cell-muted">
                        {record.PickupPoint ? `${record.PickupPoint.name} — ${record.PickupPoint.scheduledTime}` : '—'}
                      </td>
                      <td>
                        <span className={`badge ${STATUS_BADGE_CLASS[record.status]}`}>
                          {STATUS_LABELS[record.status] || record.status}
                        </span>
                      </td>
                      <td className="cell-muted">{record.billingCycle === 'MONTHLY' ? 'Monthly' : 'Termly'}</td>
                      <td className="cell-muted">{formatDate(record.startDate)}</td>
                      <td className="cell-muted">{record.endDate ? formatDate(record.endDate) : '—'}</td>
                      <td className="cell-muted">{record.notes || '—'}</td>
                      <td>
                        <div className="row-actions">
                          {record.status === 'PENDING_PAYMENT' && (
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-approve"
                              onClick={() => handleTakePayment(record)}
                              aria-label={`Take payment for ${record.Student?.fullName}`}
                              title="Take payment"
                            >
                              <CashIcon />
                            </button>
                          )}
                          {record.status === 'ENROLLED' && (
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-withdraw"
                              onClick={() => handleWithdraw(record)}
                              disabled={withdrawMutation.isPending}
                              aria-label={`Withdraw ${record.Student?.fullName}`}
                              title="Withdraw"
                            >
                              <PersonExitIcon />
                            </button>
                          )}
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-delete"
                            onClick={() => handleDelete(record)}
                            disabled={deleteMutation.isPending}
                            aria-label={`Remove ${record.Student?.fullName}'s transport record`}
                            title="Remove"
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredRoster.length === 0 && (
                    <tr>
                      <td colSpan={11} className="cell-muted">No students match this filter.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <NewTransportPaymentModal
        open={paymentModalOpen}
        studentQueue={paymentQueue}
        onClose={() => setPaymentModalOpen(false)}
        onQueueComplete={() => toast.success('Done collecting payments.')}
        onRecorded={invalidate}
      />
    </div>
  );
}
