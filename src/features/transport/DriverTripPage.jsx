import {
  useEffect, useMemo, useRef, useState,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchMyDriverVehicles, startVehicleTrip, endVehicleTrip, pushVehicleLocation,
  fetchMyPickupRecord, saveMyPickupRecord, fetchMyDropoffRecord, recordMyStudentDropoff,
} from './api';
import { LiveBusMap } from './LiveBusMap';
import { SchoolMarkIcon } from '../auth/icons';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { formatDateTime } from '../../lib/formatDate';

const EMPTY_ARRAY = [];
const EMPTY_OBJECT = {};
const LOCATION_PUSH_INTERVAL_MS = 15000;
const CLOCK_TICK_MS = 1000;
const TRIP_TYPE_LABELS = { PICKUP: 'Pickup', DROPOFF: 'Drop-off' };
const PICKUP_STATUS_LABELS = { PICKED_UP: 'Picked up', MISSED: 'Missed' };

// Same icon language as AppLayout.jsx's nav icons — 24px viewBox, currentColor
// stroke, no filled emoji glyphs (a real bus/clock icon reads as part of the
// product; an emoji reads as a placeholder).
function BusIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 16V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 16h16v1.5a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1V17M6 18.5a1 1 0 0 1-1-1V16M4 11h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="8" cy="18.5" r="1.4" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="16" cy="18.5" r="1.4" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.25" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 7.5V12l3 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DriverIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.6" />
      <path d="M5 19.5c0-3.4 3.13-6 7-6s7 2.6 7 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function BadgeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="6.5" width="17" height="11" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 6.5V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function PickupIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 21s-6.5-5.35-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.65 12 21 12 21Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="12" cy="10.5" r="2.25" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function DropoffIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 11.5 12 4l8 7.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 10v8.5a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 19.5V15h4v4.5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7 5.5v13l11-6.5-11-6.5Z" fill="currentColor" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChevronIcon({ open }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`driver-roster-chevron${open ? ' open' : ''}`}
    >
      <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Never rejects — a denied/unavailable location just means the location
// can't be broadcast yet, not that the trip can't start, same fallback
// shape as DropoffRecordingPage.jsx#getCurrentPosition.
function getCurrentPosition() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 },
    );
  });
}

// Live "as of right now" clock — a driver glancing at this screen mid-trip
// should see the actual current time, not a stale render from when the page
// loaded.
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), CLOCK_TICK_MS);
    return () => clearInterval(id);
  }, []);
  return now;
}

const ROSTER_PAGE_SIZE = 10;

// Collapse/search/pagination behavior shared by both roster lists below —
// identical in each, so it's factored out once rather than duplicated.
function useRosterListControls(students) {
  const [open, setOpen] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter((student) => (
      student.fullName.toLowerCase().includes(q) || student.studentNumber.toLowerCase().includes(q)
    ));
  }, [students, search]);

  // Searching down to a smaller set (or the roster itself shrinking) can
  // leave `page` pointing past the new last page — reset to 1 whenever the
  // filtered set changes rather than stranding the driver on an empty page.
  useEffect(() => {
    setPage(1);
  }, [search]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / ROSTER_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageStudents = filteredStudents.slice(
    (currentPage - 1) * ROSTER_PAGE_SIZE,
    currentPage * ROSTER_PAGE_SIZE,
  );

  return {
    open, setOpen, search, setSearch, pageStudents, filteredCount: filteredStudents.length, currentPage, totalPages, setPage,
  };
}

function RosterPagination({ currentPage, totalPages, onChange }) {
  if (totalPages <= 1) return null;
  return (
    <div className="driver-roster-pagination">
      <button type="button" onClick={() => onChange(currentPage - 1)} disabled={currentPage <= 1}>
        Previous
      </button>
      <span className="cell-muted">Page {currentPage} of {totalPages}</span>
      <button type="button" onClick={() => onChange(currentPage + 1)} disabled={currentPage >= totalPages}>
        Next
      </button>
    </div>
  );
}

// Today's pickup roster for the driver's own vehicle — mirrors
// PickupRecordsPage.jsx's data shape, but recorded one tap at a time (not
// batch-saved) since a driver marks each student as they board, not all at
// once at a desk.
function DriverPickupList({ vehicleId }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const queryKey = ['my-pickup-record', vehicleId];

  const { data: record, isLoading } = useQuery({
    queryKey,
    queryFn: () => fetchMyPickupRecord(vehicleId),
    enabled: !!vehicleId,
  });

  const students = record?.students || EMPTY_ARRAY;
  const statuses = record?.statuses || EMPTY_OBJECT;
  const statusValues = Object.values(statuses);
  const pickedCount = statusValues.filter((s) => s === 'PICKED_UP').length;
  const missedCount = statusValues.filter((s) => s === 'MISSED').length;

  const {
    open, setOpen, search, setSearch, pageStudents, filteredCount, currentPage, totalPages, setPage,
  } = useRosterListControls(students);

  const markMutation = useMutation({
    mutationFn: ({ studentId, status }) => saveMyPickupRecord(vehicleId, { records: [{ studentId, status }] }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save pickup status.')),
  });

  const isMarking = (studentId) => markMutation.isPending && markMutation.variables?.studentId === studentId;

  if (isLoading) return <p className="driver-empty-state">Loading pickup list…</p>;
  if (students.length === 0) return <p className="driver-empty-state">No students are enrolled on this vehicle.</p>;

  return (
    <section className="driver-card driver-roster" aria-label="Pickup list">
      <button
        type="button"
        className="driver-roster-toggle"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <span className="driver-roster-toggle-title">
          <h2>Pickup list</h2>
          <span className="driver-roster-stats">
            <span className="driver-roster-stat picked">{pickedCount} picked</span>
            <span className="driver-roster-stat missed">{missedCount} missed</span>
          </span>
        </span>
        <ChevronIcon open={open} />
      </button>

      {open && (
        <>
          <input
            type="text"
            className="driver-roster-search"
            placeholder="Search by name or student number"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search pickup list"
          />
          <ul className="dropoff-roster-list">
            {filteredCount === 0 && (
              <li className="driver-empty-state">No students match this search.</li>
            )}
            {pageStudents.map((student, index) => {
              const status = statuses[student.id];
              return (
                <li key={student.id} className={`dropoff-roster-card${status ? ' is-done' : ''}`}>
                  <div className="dropoff-roster-card-main">
                    <span className="dropoff-roster-card-index">{(currentPage - 1) * ROSTER_PAGE_SIZE + index + 1}</span>
                    <div className="dropoff-roster-card-info">
                      <p className="dropoff-roster-card-name">{student.fullName}</p>
                      <p className="dropoff-roster-card-meta">
                        {[
                          student.className,
                          student.pickupPoint ? `${student.pickupPoint.name} · ${student.pickupPoint.scheduledTime}` : 'No pickup point set',
                        ].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                  </div>
                  <div className="dropoff-roster-card-action">
                    {status ? (
                      <span className={`badge ${status === 'PICKED_UP' ? 'badge-status-active' : 'badge-status-withdrawn'}`}>
                        {PICKUP_STATUS_LABELS[status]}
                      </span>
                    ) : (
                      <div className="driver-roster-actions">
                        <button
                          type="button"
                          className="dropoff-record-button picked"
                          onClick={() => markMutation.mutate({ studentId: student.id, status: 'PICKED_UP' })}
                          disabled={isMarking(student.id)}
                        >
                          <CheckIcon />
                          Picked up
                        </button>
                        <button
                          type="button"
                          className="dropoff-record-button missed"
                          onClick={() => markMutation.mutate({ studentId: student.id, status: 'MISSED' })}
                          disabled={isMarking(student.id)}
                        >
                          <XIcon />
                          Missed
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <RosterPagination currentPage={currentPage} totalPages={totalPages} onChange={setPage} />
        </>
      )}
    </section>
  );
}

// Today's drop-off roster, same one-tap-per-student capture (including
// geolocation) as DropoffRecordingPage.jsx, scoped to the driver's own
// vehicle via the /drivers/vehicles/:vehicleId endpoints.
function DriverDropoffList({ vehicleId }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const queryKey = ['my-dropoff-record', vehicleId];

  const { data: record, isLoading } = useQuery({
    queryKey,
    queryFn: () => fetchMyDropoffRecord(vehicleId),
    enabled: !!vehicleId,
  });

  const students = record?.students || EMPTY_ARRAY;
  const records = record?.records || EMPTY_OBJECT;
  const droppedOffCount = Object.keys(records).length;
  const remainingCount = students.length - droppedOffCount;

  const {
    open, setOpen, search, setSearch, pageStudents, filteredCount, currentPage, totalPages, setPage,
  } = useRosterListControls(students);

  const recordMutation = useMutation({
    mutationFn: async (studentId) => {
      const reading = await getCurrentPosition();
      return recordMyStudentDropoff(vehicleId, {
        studentId,
        latitude: reading?.latitude ?? null,
        longitude: reading?.longitude ?? null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Drop-off recorded.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to record drop-off.')),
  });

  const isRecording = (studentId) => recordMutation.isPending && recordMutation.variables === studentId;

  if (isLoading) return <p className="driver-empty-state">Loading drop-off list…</p>;
  if (students.length === 0) return <p className="driver-empty-state">No students are enrolled on this vehicle.</p>;

  return (
    <section className="driver-card driver-roster" aria-label="Drop-off list">
      <button
        type="button"
        className="driver-roster-toggle"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <span className="driver-roster-toggle-title">
          <h2>Drop-off list</h2>
          <span className="driver-roster-stats">
            <span className="driver-roster-stat done">{droppedOffCount} dropped off</span>
            <span className="driver-roster-stat pending">{remainingCount} remaining</span>
          </span>
        </span>
        <ChevronIcon open={open} />
      </button>

      {open && (
        <>
          <input
            type="text"
            className="driver-roster-search"
            placeholder="Search by name or student number"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search drop-off list"
          />
          <ul className="dropoff-roster-list">
            {filteredCount === 0 && (
              <li className="driver-empty-state">No students match this search.</li>
            )}
            {pageStudents.map((student, index) => {
              const done = records[student.id];
              return (
                <li key={student.id} className={`dropoff-roster-card${done ? ' is-done' : ''}`}>
                  <div className="dropoff-roster-card-main">
                    <span className="dropoff-roster-card-index">{(currentPage - 1) * ROSTER_PAGE_SIZE + index + 1}</span>
                    <div className="dropoff-roster-card-info">
                      <p className="dropoff-roster-card-name">{student.fullName}</p>
                      <p className="dropoff-roster-card-meta">
                        {[student.className, student.studentNumber].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                  </div>
                  <div className="dropoff-roster-card-action">
                    {done ? (
                      <span className="badge badge-status-active">Dropped off</span>
                    ) : (
                      <button
                        type="button"
                        className="dropoff-record-button"
                        onClick={() => recordMutation.mutate(student.id)}
                        disabled={isRecording(student.id)}
                      >
                        {!isRecording(student.id) && <CheckIcon />}
                        {isRecording(student.id) ? 'Recording…' : 'Record drop-off'}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <RosterPagination currentPage={currentPage} totalPages={totalPages} onChange={setPage} />
        </>
      )}
    </section>
  );
}

// Mobile-first single screen for whoever's driving — no sidebar chrome,
// just "pick your vehicle, start the trip, keep the screen on." Location is
// sampled on a fixed interval (rather than on every raw geolocation event)
// to bound how many requests a phone on a moving bus fires off.
export function DriverTripPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [vehicleId, setVehicleId] = useState('');
  const [tripType, setTripType] = useState('PICKUP');
  const [position, setPosition] = useState(null);
  const intervalRef = useRef(null);
  const now = useNow();

  const { data: vehicles = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['my-driver-vehicles'],
    queryFn: fetchMyDriverVehicles,
  });

  useEffect(() => {
    if (!vehicleId && vehicles.length > 0) setVehicleId(vehicles[0].id);
  }, [vehicles, vehicleId]);

  // Falls back to the first vehicle rather than requiring vehicleId to be
  // set first — the effect above sets it asynchronously, so without this
  // fallback there's one render (right after vehicles load) where vehicleId
  // is still '' and `vehicle` would be undefined.
  const vehicle = vehicles.find((v) => v.id === vehicleId) || vehicles[0];
  const tripActive = !!vehicle?.activeTrip;
  const activeTripType = tripActive ? vehicle.activeTrip.tripType : null;

  const startMutation = useMutation({
    mutationFn: () => startVehicleTrip(vehicleId, tripType),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-driver-vehicles'] });
      toast.success('Trip started — parents have been notified.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to start trip.')),
  });

  const endMutation = useMutation({
    mutationFn: () => endVehicleTrip(vehicleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-driver-vehicles'] });
      toast.success('Trip ended.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to end trip.')),
  });

  // Runs only while this vehicle's trip is active — pushes a fresh location
  // reading immediately, then on a fixed interval, and always cleans up on
  // unmount/vehicle switch/trip end so a stale timer never outlives its trip.
  // Also mirrors each reading into local state so the driver sees their own
  // position on a map, not just parents.
  useEffect(() => {
    if (!tripActive) {
      setPosition(null);
      return undefined;
    }

    let cancelled = false;
    const push = async () => {
      const reading = await getCurrentPosition();
      if (cancelled || !reading) return;
      setPosition(reading);
      try {
        await pushVehicleLocation(vehicleId, reading);
      } catch {
        // Best-effort — a single missed ping isn't worth interrupting the driver.
      }
    };

    push();
    intervalRef.current = setInterval(push, LOCATION_PUSH_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(intervalRef.current);
    };
  }, [tripActive, vehicleId]);

  const brandLogo = user?.schoolLogoUrl || null;

  return (
    <div className="driver-page">
      <div className="driver-brand-row">
        <span className="driver-brand-mark">
          {brandLogo ? <img src={brandLogo} alt="" /> : <SchoolMarkIcon />}
        </span>
        <span className="driver-brand-name">{user?.schoolName || 'School'}</span>
      </div>

      <header className="driver-header">
        <div className="driver-header-title">
          <span className="driver-header-icon"><BusIcon /></span>
          <h1>My Bus</h1>
        </div>
        <div className="driver-header-clock">
          <ClockIcon />
          <span>{formatDateTime(now)}</span>
        </div>
      </header>

      {isLoading ? (
        <p className="driver-empty-state">Loading…</p>
      ) : vehicles.length === 0 ? (
        <p className="driver-empty-state">You aren't assigned as the driver of any active vehicle.</p>
      ) : (
        <>
          <section className="driver-card driver-vehicle-card" aria-label="Bus details">
            <span className="driver-vehicle-icon"><BusIcon size={26} /></span>
            <div className="driver-vehicle-info">
              <p className="driver-vehicle-name">{vehicle.name}</p>
              <p className="driver-vehicle-reg">
                <BadgeIcon />
                <span>{vehicle.registrationNumber}</span>
              </p>
            </div>
            {vehicles.length > 1 && (
              <select
                className="driver-vehicle-switch"
                aria-label="Switch vehicle"
                value={vehicle?.id || ''}
                onChange={(e) => setVehicleId(e.target.value)}
                disabled={tripActive}
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            )}
          </section>

          <div className="driver-info-row">
            <DriverIcon />
            <div>
              <span className="driver-info-label">Driver</span>
              <span className="driver-info-value">{user?.fullName || '—'}</span>
            </div>
          </div>

          <div className={`driver-status-banner${tripActive ? ' is-active' : ''}`} role="status">
            <span className="driver-status-dot" aria-hidden="true" />
            <span>
              {tripActive
                ? `${TRIP_TYPE_LABELS[activeTripType] || 'Trip'} in progress`
                : 'No active trip'}
            </span>
          </div>

          {tripActive && (
            position ? (
              <LiveBusMap latitude={position.latitude} longitude={position.longitude} label={vehicle.name} />
            ) : (
              <p className="driver-empty-state">Getting your location…</p>
            )
          )}

          {tripActive && activeTripType === 'PICKUP' && <DriverPickupList vehicleId={vehicle.id} />}
          {tripActive && activeTripType === 'DROPOFF' && <DriverDropoffList vehicleId={vehicle.id} />}

          {!tripActive && (
            <fieldset className="driver-trip-type-select">
              <legend>Trip type</legend>
              <button
                type="button"
                className={`driver-trip-type-option${tripType === 'PICKUP' ? ' selected' : ''}`}
                aria-pressed={tripType === 'PICKUP'}
                onClick={() => setTripType('PICKUP')}
              >
                <PickupIcon />
                <span>
                  <strong>Pickup</strong>
                  <small>Heading out to collect students</small>
                </span>
              </button>
              <button
                type="button"
                className={`driver-trip-type-option${tripType === 'DROPOFF' ? ' selected' : ''}`}
                aria-pressed={tripType === 'DROPOFF'}
                onClick={() => setTripType('DROPOFF')}
              >
                <DropoffIcon />
                <span>
                  <strong>Drop-off</strong>
                  <small>Heading out to take students home</small>
                </span>
              </button>
            </fieldset>
          )}

          {tripActive ? (
            <button
              type="button"
              className="driver-trip-cta end"
              onClick={() => endMutation.mutate()}
              disabled={endMutation.isPending}
            >
              <StopIcon />
              {endMutation.isPending ? 'Ending…' : 'End Trip'}
            </button>
          ) : (
            <button
              type="button"
              className="driver-trip-cta start"
              onClick={() => startMutation.mutate()}
              disabled={startMutation.isPending || !vehicleId}
            >
              <PlayIcon />
              {startMutation.isPending ? 'Starting…' : 'Start Trip'}
            </button>
          )}

          {tripActive && (
            <p className="driver-sharing-note">
              <span className="driver-sharing-dot" aria-hidden="true" />
              Sharing your location every 15 seconds. Keep this page open.
            </p>
          )}
        </>
      )}
    </div>
  );
}
