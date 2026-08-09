import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchDropoffReport, fetchVehicles } from './api';
import { formatDate } from '../../lib/formatDate';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, DocumentChartIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];

function monthsAgo(n) {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return d.toISOString().slice(0, 10);
}

function mapUrl(latitude, longitude) {
  if (latitude === null || latitude === undefined || longitude === null || longitude === undefined) return null;
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

function formatTime(dateTimeString) {
  return new Date(dateTimeString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// Every drop-off recorded across all students/vehicles for a chosen period —
// the counterpart to Transport Billing's "what happened this period" shape,
// but for drop-offs rather than invoices. A single student's own history is
// Drop-off History, not this page.
export function DropoffReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [vehicleFilter, setVehicleFilter] = useState('all');
  const [from, setFrom] = useState(monthsAgo(1));
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));

  const { data: vehicles = EMPTY_ARRAY } = useQuery({ queryKey: ['vehicles'], queryFn: fetchVehicles });

  const { data, isLoading } = useQuery({
    queryKey: ['dropoff-report', vehicleFilter, from, to],
    queryFn: () => fetchDropoffReport({
      vehicleId: vehicleFilter !== 'all' ? vehicleFilter : undefined, from, to,
    }),
  });
  const records = data?.records || EMPTY_ARRAY;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><DocumentChartIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Drop-off Report</h2>
          <p className="page-subhead">
            Every student drop-off recorded across the fleet for the selected period. Narrow to one vehicle to check a
            single route&apos;s drop-offs instead of the whole fleet&apos;s.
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
              <label htmlFor="dropoff-report-vehicle">Vehicle</label>
              <select id="dropoff-report-vehicle" value={vehicleFilter} onChange={(e) => setVehicleFilter(e.target.value)}>
                <option value="all">All vehicles</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="dropoff-report-from">From</label>
              <DatePicker id="dropoff-report-from" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="dropoff-report-to">To</label>
              <DatePicker id="dropoff-report-to" value={to} onChange={(e) => setTo(e.target.value)} />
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
                    <th>#</th><th>Student</th><th>Student #</th><th>Vehicle</th><th>Date</th><th>Time</th><th>Location</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((record, index) => (
                    <tr key={record.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{record.studentName || '—'}</td>
                      <td className="cell-muted">{record.studentNumber || '—'}</td>
                      <td className="cell-muted">{record.vehicleName || '—'}</td>
                      <td className="cell-muted">{formatDate(record.date)}</td>
                      <td className="cell-muted">{formatTime(record.droppedOffAt)}</td>
                      <td className="cell-muted">
                        {mapUrl(record.latitude, record.longitude) ? (
                          <a href={mapUrl(record.latitude, record.longitude)} target="_blank" rel="noreferrer">View on map</a>
                        ) : '—'}
                      </td>
                    </tr>
                  ))}
                  {records.length === 0 && (
                    <tr>
                      <td colSpan={7} className="cell-muted">No drop-offs recorded in this period.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>

        {!isLoading && (
          <PageCard.Footer>
            <p className="cell-muted">{records.length} drop-off{records.length === 1 ? '' : 's'} in this period</p>
          </PageCard.Footer>
        )}
      </PageCard>
    </div>
  );
}
