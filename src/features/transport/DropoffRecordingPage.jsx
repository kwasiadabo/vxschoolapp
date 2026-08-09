import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchVehicles, fetchDropoffRecord, recordStudentDropoff } from './api';
import { describeNotifications } from '../financials/notifications';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { ChevronIcon, LocationArrowIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];
const EMPTY_OBJECT = {};

function today() {
  return new Date().toISOString().slice(0, 10);
}

function mapUrl(latitude, longitude) {
  if (latitude === null || latitude === undefined || longitude === null || longitude === undefined) return null;
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

function formatTime(dateTimeString) {
  return new Date(dateTimeString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// Resolves with coordinates when available, or nulls when denied/unsupported
// /timed out — never rejects, so a drop-off is always still recordable even
// without location permission.
function getCurrentPosition() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve({ latitude: null, longitude: null });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => resolve({ latitude: null, longitude: null }),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 },
    );
  });
}

// Live, one-tap-per-student recording — meant to be used on a phone by
// whoever's riding the bus. Each tap captures the device's current location
// (best-effort) and the server's current time, saves immediately, and fires
// the parent SMS/email right away — there's no separate "save the whole
// roster" step like Pickup Records, since each drop-off happens at its own
// moment and location along the route.
export function DropoffRecordingPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();

  const [vehicleId, setVehicleId] = useState('');
  const [date, setDate] = useState(today());

  const { data: vehicles = EMPTY_ARRAY } = useQuery({ queryKey: ['vehicles'], queryFn: fetchVehicles });
  const activeVehicles = vehicles.filter((v) => v.status === 'ACTIVE');

  const queryKey = ['dropoff-record', vehicleId, date];
  const { data: record, isLoading } = useQuery({
    queryKey,
    queryFn: () => fetchDropoffRecord({ vehicleId, date }),
    enabled: !!vehicleId && !!date,
  });

  const students = record?.students || EMPTY_ARRAY;
  const records = record?.records || EMPTY_OBJECT;
  const droppedOffCount = Object.keys(records).length;

  const recordMutation = useMutation({
    mutationFn: async (studentId) => {
      const { latitude, longitude } = await getCurrentPosition();
      return recordStudentDropoff({
        studentId, vehicleId, latitude, longitude,
      });
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey });
      const notificationSummary = describeNotifications(result.notifications);
      toast.success(`Drop-off recorded.${notificationSummary ? ` ${notificationSummary}.` : ''}`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to record drop-off.')),
  });

  const isRecording = (studentId) => recordMutation.isPending && recordMutation.variables === studentId;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><LocationArrowIcon /></span>
        <div className="page-header-text">
          <h2>Drop-off Recording</h2>
          <p className="page-subhead">
            Record each student as they're dropped off. Tap "Record drop-off" the moment it happens — your device's
            location (if allowed) and the current time are captured automatically, and the parent is texted/emailed
            right away. Best used from the vehicle itself, right as each student steps off.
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

      <div className="dropoff-recording-filters">
        <div className="form-field">
          <label htmlFor="dropoff-record-vehicle">Vehicle</label>
          <select id="dropoff-record-vehicle" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
            <option value="">Select vehicle</option>
            {activeVehicles.map((v) => (
              <option key={v.id} value={v.id}>{v.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="dropoff-record-date">Date</label>
          <DatePicker id="dropoff-record-date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>

      {!vehicleId ? (
        <p className="cell-muted">Select a vehicle and date to record drop-offs.</p>
      ) : isLoading ? (
        <p>Loading…</p>
      ) : students.length === 0 ? (
        <p className="cell-muted">No students are currently enrolled on this vehicle.</p>
      ) : (
        <div>
          <div className="report-summary-grid">
            <div className="report-stat">
              <span className="report-stat-label">Dropped off</span>
              <span className="report-stat-value">{droppedOffCount}</span>
            </div>
            <div className="report-stat">
              <span className="report-stat-label">Not yet dropped off</span>
              <span className="report-stat-value">{students.length - droppedOffCount}</span>
            </div>
            <div className="report-stat">
              <span className="report-stat-label">On this vehicle</span>
              <span className="report-stat-value">{students.length}</span>
            </div>
          </div>

          <ul className="dropoff-roster-list">
            {students.map((student, index) => {
              const done = records[student.id];
              const location = done ? mapUrl(done.latitude, done.longitude) : null;
              return (
                <li key={student.id} className={`dropoff-roster-card${done ? ' is-done' : ''}`}>
                  <div className="dropoff-roster-card-main">
                    <span className="dropoff-roster-card-index">{index + 1}</span>
                    <div className="dropoff-roster-card-info">
                      <p className="dropoff-roster-card-name">{student.fullName}</p>
                      <p className="dropoff-roster-card-meta">
                        {student.studentNumber}
                        {student.pickupPoint ? ` · ${student.pickupPoint.name}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="dropoff-roster-card-action">
                    {done ? (
                      <div className="dropoff-roster-card-done">
                        <span className="badge badge-status-active">Dropped off {formatTime(done.droppedOffAt)}</span>
                        {location && <a href={location} target="_blank" rel="noreferrer">View on map</a>}
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="dropoff-record-button"
                        onClick={() => recordMutation.mutate(student.id)}
                        disabled={isRecording(student.id)}
                      >
                        {isRecording(student.id) ? 'Recording…' : 'Record drop-off'}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
