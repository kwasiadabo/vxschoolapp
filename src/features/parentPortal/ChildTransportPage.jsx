import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { fetchChildren, fetchChildTransport, fetchChildLiveTransport } from './api';
import { LiveBusMap } from '../transport/LiveBusMap';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { useState } from 'react';
import { ChevronIcon, TransportIcon } from '../../app/AppLayout';

const LIVE_TRANSPORT_REFRESH_MS = 15000;

const PICKUP_LABELS = { PICKED_UP: 'Picked up', MISSED: 'Missed' };
const LIVE_TRIP_BANNERS = {
  PICKUP: '🚌 Bus is on the way to pick up — tracking live.',
  DROPOFF: '🚌 Bus is on the way to drop off — tracking live.',
};

export function ChildTransportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { studentId } = useParams();

  const { data: children = [] } = useQuery({ queryKey: ['parent-children'], queryFn: fetchChildren });
  const child = children.find((c) => c.id === studentId);

  const { data: transport, isLoading } = useQuery({
    queryKey: ['parent-child-transport', studentId],
    queryFn: () => fetchChildTransport(studentId),
    enabled: !!studentId,
  });

  const { data: liveTransport } = useQuery({
    queryKey: ['parent-child-live-transport', studentId],
    queryFn: () => fetchChildLiveTransport(studentId),
    enabled: !!studentId && !!transport?.enrolled,
    refetchInterval: LIVE_TRANSPORT_REFRESH_MS,
  });

  return (
    <div>
      <Link to={`/parent/children/${studentId}`} className="back-link">← Back to {child?.fullName || 'profile'}</Link>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><TransportIcon /></span>
        <div>
          <h2>Transport — {child?.fullName || ''}</h2>
          <p className="page-subhead">
            Bus/van assignment, recent pickups, and the transport fee balance. A red balance means it&apos;s overdue —
            the full pickup and drop-off history is one link away.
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
        <div className="table-toolbar-actions">
          <Link to={`/parent/children/${studentId}/transport-history`} className="landing-link">
            View full pickup &amp; drop-off history
          </Link>
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : !transport?.enrolled ? (
        <p className="cell-muted">{child?.fullName?.split(' ')[0] || 'Your child'} isn't currently on the school transport roster.</p>
      ) : (
        <div>
          {liveTransport?.tripActive && (
            <>
              <p className="cell-positive">
                {LIVE_TRIP_BANNERS[liveTransport.tripType] || '🚌 Bus is on the way — tracking live.'}
              </p>
              <LiveBusMap
                latitude={liveTransport.location?.latitude}
                longitude={liveTransport.location?.longitude}
                label={liveTransport.vehicle?.name}
              />
            </>
          )}

          <dl className="ward-profile-details">
            <div>
              <dt>Vehicle</dt>
              <dd>{transport.vehicle?.name || '—'}</dd>
            </div>
            <div>
              <dt>Driver</dt>
              <dd>{transport.vehicle?.driverName || 'Not assigned'}</dd>
            </div>
            <div>
              <dt>Pickup point</dt>
              <dd>{transport.pickupPoint ? transport.pickupPoint.name : 'Not set'}</dd>
            </div>
            <div>
              <dt>Pickup time</dt>
              <dd>{transport.pickupPoint ? transport.pickupPoint.scheduledTime : '—'}</dd>
            </div>
            <div>
              <dt>Today's pickup</dt>
              <dd>
                {transport.todayPickup
                  ? `${PICKUP_LABELS[transport.todayPickup.status]} — ${formatDate(transport.todayPickup.date)}`
                  : 'Not recorded yet'}
              </dd>
            </div>
          </dl>

          {transport.recentPickups?.length > 0 && (
            <>
              <h3>Recent pickups</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>Date</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {transport.recentPickups.map((record) => (
                      <tr key={record.date}>
                        <td>{formatDate(record.date)}</td>
                        <td>
                          <span className={`badge ${record.status === 'PICKED_UP' ? 'badge-status-active' : 'badge-status-withdrawn'}`}>
                            {PICKUP_LABELS[record.status]}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {transport.fee && (
            <>
              <h3>Transport fee — {transport.fee.periodLabel}</h3>
              {transport.fee.status === 'DEFAULTED' && (
                <p className="cell-negative">Payment is overdue (due {formatDate(transport.fee.dueDate)}).</p>
              )}
              <dl className="ward-profile-details">
                <div>
                  <dt>Amount</dt>
                  <dd>{formatGHS(transport.fee.amountPesewas)}</dd>
                </div>
                <div>
                  <dt>Paid</dt>
                  <dd>{formatGHS(transport.fee.paidPesewas)}</dd>
                </div>
                <div>
                  <dt>Balance</dt>
                  <dd className={transport.fee.balancePesewas > 0 ? 'cell-negative' : 'cell-positive'}>
                    {formatGHS(Math.max(transport.fee.balancePesewas, 0))}
                  </dd>
                </div>
                <div>
                  <dt>Due date</dt>
                  <dd>{formatDate(transport.fee.dueDate)}</dd>
                </div>
              </dl>
            </>
          )}
        </div>
      )}
    </div>
  );
}
