import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchPickupReport, fetchDropoffReport, fetchVehicles } from './api';
import { fetchAcademicYears, fetchTerms } from '../academic/api';
import { formatDate } from '../../lib/formatDate';
import { PageCard } from '../../components/PageCard';
import { ActivityPulseIcon, ChevronIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];
const PICKUP_LABELS = { PICKED_UP: 'Picked up', MISSED: 'Missed' };

function monthsAgo(n) {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return d.toISOString().slice(0, 10);
}
const today = () => new Date().toISOString().slice(0, 10);

function mapUrl(latitude, longitude) {
  if (latitude === null || latitude === undefined || longitude === null || longitude === undefined) return null;
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}
function formatTime(dateTimeString) {
  return new Date(dateTimeString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// Fleet-wide pickup + drop-off activity, filterable by vehicle, driver, and
// either an academic year/term or an explicit date range — the "what has
// this driver/vehicle actually done" report, as opposed to
// PickupReportPage/DropoffHistoryPage's per-student view. Reuses
// transport/service.js#getPickupReport/getDropoffReport, extended to accept
// driverStaffId/academicYearId/termId alongside the existing vehicleId/from/to.
export function DriverActivityHistoryPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [vehicleId, setVehicleId] = useState('all');
  const [driverStaffId, setDriverStaffId] = useState('all');
  const [academicYearId, setAcademicYearId] = useState('');
  const [termId, setTermId] = useState('');
  const [from, setFrom] = useState(monthsAgo(1));
  const [to, setTo] = useState(today());

  const { data: vehicles = EMPTY_ARRAY } = useQuery({ queryKey: ['vehicles'], queryFn: fetchVehicles });
  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', academicYearId],
    queryFn: () => fetchTerms(academicYearId),
    enabled: !!academicYearId,
  });

  const drivers = useMemo(() => {
    const byId = new Map();
    vehicles.forEach((v) => {
      if (v.driver) byId.set(v.driver.id, v.driver.fullName);
    });
    return Array.from(byId, ([id, fullName]) => ({ id, fullName }));
  }, [vehicles]);

  // A term/academic year takes precedence over the date range server-side
  // (see resolveReportFilters) — the date inputs are disabled whenever
  // either is selected so the UI doesn't imply they're both in effect.
  const usingPeriodFilter = !!(termId || academicYearId);
  const filters = {
    vehicleId: vehicleId !== 'all' ? vehicleId : undefined,
    driverStaffId: driverStaffId !== 'all' ? driverStaffId : undefined,
    academicYearId: academicYearId || undefined,
    termId: termId || undefined,
    from: usingPeriodFilter ? undefined : from,
    to: usingPeriodFilter ? undefined : to,
  };

  const { data: pickupData, isLoading: pickupLoading } = useQuery({
    queryKey: ['pickup-report', filters],
    queryFn: () => fetchPickupReport(filters),
  });
  const { data: dropoffData, isLoading: dropoffLoading } = useQuery({
    queryKey: ['dropoff-report', filters],
    queryFn: () => fetchDropoffReport(filters),
  });

  const pickups = pickupData?.records || EMPTY_ARRAY;
  const dropoffs = dropoffData?.records || EMPTY_ARRAY;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><ActivityPulseIcon /></span>
        <div className="page-header-text">
          <h2>Driver Activity History</h2>
          <p className="page-subhead">
            Every pickup and drop-off recorded across the fleet, filterable by vehicle, driver, and period. Useful for
            checking a specific driver&apos;s activity, not just one student&apos;s history.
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

      <div className="fee-amount-scope-row">
        <div className="form-field">
          <label htmlFor="activity-vehicle">Vehicle</label>
          <select id="activity-vehicle" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
            <option value="all">All vehicles</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>{v.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="activity-driver">Driver</label>
          <select id="activity-driver" value={driverStaffId} onChange={(e) => setDriverStaffId(e.target.value)}>
            <option value="all">All drivers</option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>{d.fullName}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="activity-year">Academic year</label>
          <select
            id="activity-year"
            value={academicYearId}
            onChange={(e) => { setAcademicYearId(e.target.value); setTermId(''); }}
          >
            <option value="">Any</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="activity-term">Term</label>
          <select
            id="activity-term"
            value={termId}
            onChange={(e) => setTermId(e.target.value)}
            disabled={!academicYearId}
          >
            <option value="">Any</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="activity-from">From</label>
          <DatePicker
            id="activity-from"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            disabled={usingPeriodFilter}
          />
        </div>
        <div className="form-field">
          <label htmlFor="activity-to">To</label>
          <DatePicker
            id="activity-to"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            disabled={usingPeriodFilter}
          />
        </div>
      </div>

      <PageCard>
        <PageCard.Header>
          <h3>Pickups</h3>
          {pickupData?.summary && (
            <p className="cell-muted">
              {pickupData.summary.pickedUpCount} picked up · {pickupData.summary.missedCount} missed
              {' '}({pickupData.summary.pickupRatePercent}% pickup rate)
            </p>
          )}
        </PageCard.Header>
        <PageCard.Body flush>
          {pickupLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>#</th><th>Student</th><th>Vehicle</th><th>Driver</th><th>Date</th><th>Status</th><th>Notes</th></tr>
                </thead>
                <tbody>
                  {pickups.map((record, index) => (
                    <tr key={record.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{record.studentName || '—'}</td>
                      <td className="cell-muted">{record.vehicleName || '—'}</td>
                      <td className="cell-muted">{record.driverName || '—'}</td>
                      <td className="cell-muted">{formatDate(record.date)}</td>
                      <td>
                        <span className={`badge ${record.status === 'PICKED_UP' ? 'badge-status-active' : 'badge-status-withdrawn'}`}>
                          {PICKUP_LABELS[record.status] || record.status}
                        </span>
                      </td>
                      <td className="cell-muted">{record.notes || '—'}</td>
                    </tr>
                  ))}
                  {pickups.length === 0 && (
                    <tr><td colSpan={7} className="cell-muted">No pickups recorded for this period.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <PageCard>
        <PageCard.Header>
          <h3>Drop-offs</h3>
        </PageCard.Header>
        <PageCard.Body flush>
          {dropoffLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>#</th><th>Student</th><th>Vehicle</th><th>Driver</th><th>Date</th><th>Time</th><th>Location</th></tr>
                </thead>
                <tbody>
                  {dropoffs.map((record, index) => (
                    <tr key={record.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{record.studentName || '—'}</td>
                      <td className="cell-muted">{record.vehicleName || '—'}</td>
                      <td className="cell-muted">{record.driverName || '—'}</td>
                      <td className="cell-muted">{formatDate(record.date)}</td>
                      <td className="cell-muted">{formatTime(record.droppedOffAt)}</td>
                      <td className="cell-muted">
                        {mapUrl(record.latitude, record.longitude) ? (
                          <a href={mapUrl(record.latitude, record.longitude)} target="_blank" rel="noreferrer">View on map</a>
                        ) : '—'}
                      </td>
                    </tr>
                  ))}
                  {dropoffs.length === 0 && (
                    <tr><td colSpan={7} className="cell-muted">No drop-offs recorded for this period.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
