import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchStudentTransport, fetchVehicles } from './api';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, RosterIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

// Read-only "who's on which bus today" view, grouped by vehicle — distinct
// from Transport Subscriptions (where a student is assigned/withdrawn) and
// from Pickup Records (the daily check-in log). This is just the standing
// roster derived from currently-ENROLLED subscriptions.
export function TransportRosterPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [vehicleFilter, setVehicleFilter] = useState('all');

  const { data: roster = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['student-transport', 'ENROLLED'],
    queryFn: () => fetchStudentTransport({ status: 'ENROLLED' }),
  });
  const { data: vehicles = EMPTY_ARRAY } = useQuery({ queryKey: ['vehicles'], queryFn: fetchVehicles });

  const groups = useMemo(() => {
    const byVehicleId = new Map();
    for (const record of roster) {
      if (vehicleFilter !== 'all' && record.vehicleId !== vehicleFilter) continue;
      const list = byVehicleId.get(record.vehicleId) || [];
      list.push(record);
      byVehicleId.set(record.vehicleId, list);
    }
    for (const list of byVehicleId.values()) {
      list.sort((a, b) => {
        const seqA = a.PickupPoint?.sequenceOrder ?? Number.MAX_SAFE_INTEGER;
        const seqB = b.PickupPoint?.sequenceOrder ?? Number.MAX_SAFE_INTEGER;
        if (seqA !== seqB) return seqA - seqB;
        return (a.Student?.fullName || '').localeCompare(b.Student?.fullName || '');
      });
    }
    return vehicles
      .filter((v) => byVehicleId.has(v.id))
      .map((v) => ({ vehicle: v, students: byVehicleId.get(v.id) }));
  }, [roster, vehicles, vehicleFilter]);

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><RosterIcon /></span>
        <div>
          <h2>Transport Roster</h2>
          <p className="page-subhead">
            Who's currently riding each bus, in pickup order. This is a read-only view of the active subscriptions — to
            assign or withdraw a student, use <strong>Transport → Subscriptions</strong>. An awaiting-payment
            subscription won&apos;t appear here until it&apos;s paid.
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
          <label htmlFor="roster-vehicle-filter">Vehicle</label>
          <select id="roster-vehicle-filter" value={vehicleFilter} onChange={(e) => setVehicleFilter(e.target.value)}>
            <option value="all">All vehicles</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>{v.name}</option>
            ))}
          </select>
        </div>
        <div className="page-header-actions">
          <button type="button" onClick={() => window.print()}>Print</button>
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : groups.length === 0 ? (
        <p className="cell-muted">No students are currently subscribed to transport.</p>
      ) : (
        groups.map(({ vehicle, students }) => (
          <PageCard key={vehicle.id}>
            <PageCard.Header>
              <h3>{vehicle.name}</h3>
              <span className="cell-muted">
                {vehicle.driver?.fullName || 'No driver assigned'} · {students.length}/{vehicle.capacity} seats
              </span>
            </PageCard.Header>
            <PageCard.Body flush>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>#</th><th>Student</th><th>Student #</th><th>Pickup point</th><th>Time</th><th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((record, index) => (
                      <tr key={record.id}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>{record.Student?.fullName || '—'}</td>
                        <td className="cell-muted">{record.Student?.studentNumber || '—'}</td>
                        <td className="cell-muted">{record.PickupPoint?.name || '—'}</td>
                        <td className="cell-muted">{record.PickupPoint?.scheduledTime || '—'}</td>
                        <td className="cell-muted">{record.notes || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </PageCard.Body>
          </PageCard>
        ))
      )}
    </div>
  );
}
