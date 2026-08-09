import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { fetchChildren, fetchChildTransportHistory } from './api';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { PageCard } from '../../components/PageCard';
import { DatePicker } from '../../components/DatePicker';
import { ChevronIcon, HistoryIcon } from '../../app/AppLayout';

const PICKUP_LABELS = { PICKED_UP: 'Picked up', MISSED: 'Missed' };

function monthsAgo(n) {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return d.toISOString().slice(0, 10);
}
const today = () => new Date().toISOString().slice(0, 10);

// Full pickup/drop-off history for one child, date-range filtered — unlike
// ChildTransportPage's snapshot (today's pickup + last 10 recent), this
// covers any period a parent wants to review. See
// parentPortal/service.js#getTransportHistory.
export function ChildTransportHistoryPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { studentId } = useParams();
  const [range, setRange] = useState({ from: monthsAgo(1), to: today() });

  const { data: children = [] } = useQuery({ queryKey: ['parent-children'], queryFn: fetchChildren });
  const child = children.find((c) => c.id === studentId);

  const { data: history, isLoading } = useQuery({
    queryKey: ['parent-child-transport-history', studentId, range.from, range.to],
    queryFn: () => fetchChildTransportHistory(studentId, range),
    enabled: !!studentId,
  });

  return (
    <div>
      <Link to={`/parent/children/${studentId}/transport`} className="back-link">← Back to Transport</Link>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><HistoryIcon /></span>
        <div className="page-header-text">
          <h2>Pickup &amp; Drop-off History — {child?.fullName || ''}</h2>
          <p className="page-subhead">
            Every recorded pickup and drop-off for this period. Choose a date range below — a missed pickup shows up
            here too, not just the successful ones, so this is the complete picture.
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
          <label htmlFor="history-from">From</label>
          <DatePicker
            id="history-from"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="history-to">To</label>
          <DatePicker
            id="history-to"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          <PageCard>
            <PageCard.Header>
              <div>
                <h3>Pickups</h3>
                <p className="dashboard-subhead">
                  {history.pickups.summary.pickedUpCount} picked up · {history.pickups.summary.missedCount} missed
                  {' '}({history.pickups.summary.pickupRatePercent}% pickup rate)
                </p>
              </div>
            </PageCard.Header>
            <PageCard.Body flush>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>Date</th><th>Status</th><th>Vehicle</th><th>Notes</th></tr>
                  </thead>
                  <tbody>
                    {history.pickups.records.map((record) => (
                      <tr key={record.date}>
                        <td>{formatDate(record.date)}</td>
                        <td>
                          <span className={`badge ${record.status === 'PICKED_UP' ? 'badge-status-active' : 'badge-status-withdrawn'}`}>
                            {PICKUP_LABELS[record.status] || record.status}
                          </span>
                        </td>
                        <td>{record.vehicleName || '—'}</td>
                        <td className="cell-muted">{record.notes || '—'}</td>
                      </tr>
                    ))}
                    {history.pickups.records.length === 0 && (
                      <tr><td colSpan={4} className="cell-muted">No pickups recorded for this period.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </PageCard.Body>
          </PageCard>

          <PageCard>
            <PageCard.Header>
              <h3>Drop-offs</h3>
            </PageCard.Header>
            <PageCard.Body flush>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>Date</th><th>Time</th><th>Vehicle</th><th>Notes</th></tr>
                  </thead>
                  <tbody>
                    {history.dropoffs.records.map((record) => (
                      <tr key={record.date}>
                        <td>{formatDate(record.date)}</td>
                        <td>{formatDateTime(record.droppedOffAt)}</td>
                        <td>{record.vehicleName || '—'}</td>
                        <td className="cell-muted">{record.notes || '—'}</td>
                      </tr>
                    ))}
                    {history.dropoffs.records.length === 0 && (
                      <tr><td colSpan={4} className="cell-muted">No drop-offs recorded for this period.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </PageCard.Body>
          </PageCard>
        </>
      )}
    </div>
  );
}
