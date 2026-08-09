import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchActiveVehicleTrips } from './api';
import { LiveBusMap } from './LiveBusMap';
import { ChevronIcon, LivePinIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];
const REFRESH_INTERVAL_MS = 15000;
const TRIP_TYPE_LABELS = { PICKUP: 'Pickup', DROPOFF: 'Drop-off' };

function formatTime(dateTimeString) {
  return new Date(dateTimeString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// Admin overview of every vehicle currently mid-trip — same LiveBusMap and
// polling shape as the parent-facing ChildTransportPage, just fleet-wide.
export function LiveFleetPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [selectedVehicleId, setSelectedVehicleId] = useState(null);

  const { data: trips = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['active-trips'],
    queryFn: fetchActiveVehicleTrips,
    refetchInterval: REFRESH_INTERVAL_MS,
  });

  const selectedTrip = trips.find((t) => t.vehicleId === selectedVehicleId) || trips[0] || null;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><LivePinIcon /></span>
        <div className="page-header-text">
          <h2>Live Fleet</h2>
          <p className="page-subhead">
            Vehicles currently on a trip, updated every 15 seconds. Select one to see its live position on the map;
            a vehicle not currently on a trip simply won&apos;t appear here.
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

      {isLoading ? (
        <p>Loading…</p>
      ) : trips.length === 0 ? (
        <p className="cell-muted">No vehicle currently has an active trip.</p>
      ) : (
        <div>
          {trips.length > 1 && (
            <div className="form-field">
              <label htmlFor="live-fleet-vehicle">Vehicle</label>
              <select
                id="live-fleet-vehicle"
                value={selectedTrip?.vehicleId || ''}
                onChange={(e) => setSelectedVehicleId(e.target.value)}
              >
                {trips.map((t) => (
                  <option key={t.vehicleId} value={t.vehicleId}>{t.vehicleName}</option>
                ))}
              </select>
            </div>
          )}

          {selectedTrip && (
            <>
              <LiveBusMap
                latitude={selectedTrip.latitude}
                longitude={selectedTrip.longitude}
                label={selectedTrip.vehicleName}
              />
              <dl className="ward-profile-details">
                <div>
                  <dt>Vehicle</dt>
                  <dd>{selectedTrip.vehicleName}</dd>
                </div>
                <div>
                  <dt>Driver</dt>
                  <dd>{selectedTrip.driverName || 'Not assigned'}</dd>
                </div>
                <div>
                  <dt>Trip type</dt>
                  <dd>{TRIP_TYPE_LABELS[selectedTrip.tripType] || selectedTrip.tripType}</dd>
                </div>
                <div>
                  <dt>Trip started</dt>
                  <dd>{formatTime(selectedTrip.startedAt)}</dd>
                </div>
                <div>
                  <dt>Last location update</dt>
                  <dd>{selectedTrip.lastPingAt ? formatTime(selectedTrip.lastPingAt) : 'Not yet received'}</dd>
                </div>
              </dl>
            </>
          )}
        </div>
      )}
    </div>
  );
}
