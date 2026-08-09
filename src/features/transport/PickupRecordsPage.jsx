import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchVehicles, fetchPickupRecord, savePickupRecord } from './api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, InboxDownIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];
const STATUSES = [
  { value: 'PICKED_UP', label: 'Picked up' },
  { value: 'MISSED', label: 'Missed' },
];

function today() {
  return new Date().toISOString().slice(0, 10);
}

// Recorded by an admin/front-desk staff member when the driver reports in —
// no separate driver login (see plan decision). Same "locked once saved"
// shape as AttendanceRegisterPage, vehicleId in place of classId.
export function PickupRecordsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();

  const [vehicleId, setVehicleId] = useState('');
  const [date, setDate] = useState(today());
  const [drafts, setDrafts] = useState({});
  const [search, setSearch] = useState('');

  const { data: vehicles = EMPTY_ARRAY } = useQuery({ queryKey: ['vehicles'], queryFn: fetchVehicles });
  const activeVehicles = vehicles.filter((v) => v.status === 'ACTIVE');

  const queryKey = ['pickup-record', vehicleId, date];
  const { data: record, isLoading } = useQuery({
    queryKey,
    queryFn: () => fetchPickupRecord({ vehicleId, date }),
    enabled: !!vehicleId && !!date,
  });

  const students = record?.students || EMPTY_ARRAY;
  const statuses = record?.statuses || {};

  useEffect(() => {
    const next = {};
    students.forEach((student) => {
      if (statuses[student.id]) next[student.id] = statuses[student.id];
    });
    setDrafts(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record]);

  const saveMutation = useMutation({
    mutationFn: savePickupRecord,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Pickup record saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save pickup record.')),
  });

  const isLocked = (studentId) => !!statuses[studentId];

  const setStatus = (studentId, status) => {
    if (isLocked(studentId)) return;
    setDrafts((prev) => ({ ...prev, [studentId]: status }));
  };

  const markAllPickedUp = () => {
    setDrafts((prev) => {
      const next = { ...prev };
      students.forEach((student) => {
        if (!isLocked(student.id)) next[student.id] = 'PICKED_UP';
      });
      return next;
    });
  };

  const handleSave = () => {
    const records = Object.entries(drafts)
      .filter(([studentId, status]) => !!status && !isLocked(studentId))
      .map(([studentId, status]) => ({ studentId, status }));
    if (records.length === 0) {
      toast.error('Mark at least one student before saving.');
      return;
    }
    saveMutation.mutate({ vehicleId, date, records });
  };

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter((student) => (
      student.fullName.toLowerCase().includes(q) || student.studentNumber.toLowerCase().includes(q)
    ));
  }, [students, search]);

  const pickedUpCount = Object.values(drafts).filter((s) => s === 'PICKED_UP').length;
  const missedCount = Object.values(drafts).filter((s) => s === 'MISSED').length;
  const unmarkedCount = students.length - (pickedUpCount + missedCount);

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><InboxDownIcon /></span>
        <div className="page-header-text">
          <h2>Pickup Records</h2>
          <p className="page-subhead">
            Record which enrolled students the driver actually picked up when the vehicle arrives at school. A student is
            locked once saved for the day — only students not yet marked stay editable. A student marked missed still
            shows up in their pickup history, so the record stays honest either way.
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
              <label htmlFor="pickup-record-vehicle">Vehicle</label>
              <select id="pickup-record-vehicle" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
                <option value="">Select vehicle</option>
                {activeVehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="pickup-record-date">Date</label>
              <DatePicker id="pickup-record-date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
        </PageCard.Header>

        <PageCard.Body>
          {!vehicleId ? (
            <p className="cell-muted">Select a vehicle and date to record pickups.</p>
          ) : isLoading ? (
            <p>Loading…</p>
          ) : students.length === 0 ? (
            <p className="cell-muted">No students are currently enrolled on this vehicle.</p>
          ) : (
            <div>
              <div className="page-header-row">
                <p className="cell-muted">{students.length} student{students.length === 1 ? '' : 's'} on this vehicle</p>
                <div className="row-actions">
                  <button type="button" onClick={markAllPickedUp}>Mark all picked up</button>
                  <button type="button" onClick={handleSave} disabled={saveMutation.isPending}>
                    {saveMutation.isPending ? 'Saving…' : 'Save pickup record'}
                  </button>
                </div>
              </div>
              <input
                type="text"
                className="filter-search"
                placeholder="Search by name or student number"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <div className="report-summary-grid">
                <div className="report-stat">
                  <span className="report-stat-label">Picked up</span>
                  <span className="report-stat-value">{pickedUpCount}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Missed</span>
                  <span className="report-stat-value">{missedCount}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Not yet marked</span>
                  <span className="report-stat-value">{unmarkedCount}</span>
                </div>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Student</th>
                      <th>Student #</th>
                      <th>Pickup point</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((student, index) => (
                      <tr key={student.id}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>{student.fullName}</td>
                        <td className="cell-muted">{student.studentNumber}</td>
                        <td className="cell-muted">
                          {student.pickupPoint ? `${student.pickupPoint.name} — ${student.pickupPoint.scheduledTime}` : '—'}
                        </td>
                        <td>
                          {isLocked(student.id) ? (
                            <div className="attendance-status-locked">
                              <span className={`attendance-status-badge status-${statuses[student.id] === 'PICKED_UP' ? 'present' : 'absent'}`}>
                                {STATUSES.find((s) => s.value === statuses[student.id])?.label}
                              </span>
                              <span className="cell-muted">Saved</span>
                            </div>
                          ) : (
                            <div className="attendance-status-group" role="radiogroup" aria-label={`Pickup status for ${student.fullName}`}>
                              {STATUSES.map((s) => (
                                <label
                                  key={s.value}
                                  className={`attendance-status-option status-${s.value === 'PICKED_UP' ? 'present' : 'absent'}${drafts[student.id] === s.value ? ' checked' : ''}`}
                                >
                                  <input
                                    type="radio"
                                    name={`pickup-status-${student.id}`}
                                    checked={drafts[student.id] === s.value}
                                    onChange={() => setStatus(student.id, s.value)}
                                  />
                                  {s.label}
                                </label>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                    {filteredStudents.length === 0 && (
                      <tr>
                        <td colSpan={5} className="cell-muted">No students match this search.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
