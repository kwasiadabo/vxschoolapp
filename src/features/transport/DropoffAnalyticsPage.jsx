import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList, Cell,
} from 'recharts';
import { fetchDropoffAnalytics, fetchVehicles } from './api';
import { useTheme } from '../../store/ThemeContext';
import { ChevronIcon, PieChartIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];

// Same validated palette + theme wiring as the Fees/Payment analytics pages
// — reused verbatim rather than re-picked, per the dataviz skill: one
// system, not a new one per page.
const CATEGORICAL = {
  light: ['#2a78d6', '#1baf7a', '#eda100', '#008300', '#4a3aa7', '#e34948', '#e87ba4', '#eb6834'],
  dark: ['#3987e5', '#199e70', '#c98500', '#008300', '#9085e9', '#e66767', '#d55181', '#d95926'],
};
const CHROME = {
  light: { grid: '#e1e0d9', tick: '#52514e' },
  dark: { grid: '#2c2c2a', tick: '#c3c2b7' },
};

function monthsAgo(n) {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return d.toISOString().slice(0, 10);
}

function mapUrl(latitude, longitude) {
  if (latitude === null || latitude === undefined || longitude === null || longitude === undefined) return null;
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

function formatMinutesAsTime(minutes) {
  if (minutes === null || minutes === undefined) return '—';
  const totalMinutes = Math.round(minutes);
  const hours24 = Math.floor(totalMinutes / 60) % 24;
  const mins = totalMinutes % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(mins).padStart(2, '0')} ${period}`;
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="chart-tooltip">
      {label && <p className="chart-tooltip-label">{label}</p>}
      {payload.map((entry) => (
        <p key={entry.dataKey || entry.name} className="chart-tooltip-row">
          <span style={{ color: entry.color }}>●</span> {entry.name}: {Number(entry.value).toLocaleString()}
        </p>
      ))}
    </div>
  );
}

// Location "buckets" here are clusters of the actual recorded GPS
// coordinates (see getDropoffAnalytics), not the student's nominal pickup
// point — busiest/quietest reflects where drop-offs are really happening.
export function DropoffAnalyticsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { theme } = useTheme();
  const categorical = CATEGORICAL[theme] || CATEGORICAL.light;
  const chrome = CHROME[theme] || CHROME.light;

  const [vehicleFilter, setVehicleFilter] = useState('all');
  const [range, setRange] = useState({ from: monthsAgo(1), to: new Date().toISOString().slice(0, 10) });

  const { data: vehicles = EMPTY_ARRAY } = useQuery({ queryKey: ['vehicles'], queryFn: fetchVehicles });

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['dropoff-analytics', vehicleFilter, range.from, range.to],
    queryFn: () => fetchDropoffAnalytics({
      vehicleId: vehicleFilter !== 'all' ? vehicleFilter : undefined, from: range.from, to: range.to,
    }),
  });

  const locationData = useMemo(() => (analytics?.locations || []).map((l) => ({
    name: l.label, count: l.dropoffCount, avgTime: l.averageDropoffTimeMinutes, lat: l.centroidLatitude, lng: l.centroidLongitude,
  })), [analytics]);

  const vehicleData = useMemo(() => (analytics?.perVehicle || []).map((v) => ({
    name: v.vehicleName || 'Unknown vehicle',
    count: v.dropoffCount,
    avgTime: v.averageDropoffTimeMinutes,
    earliest: v.earliestDropoffTimeMinutes,
    latest: v.latestDropoffTimeMinutes,
  })), [analytics]);

  const busiestLocation = locationData[0];
  const quietestLocation = locationData[locationData.length - 1];

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><PieChartIcon /></span>
        <div className="page-header-text">
          <h2>Drop-off Analytics</h2>
          <p className="page-subhead">
            Busiest and quietest drop-off locations, and drop-off timing, across the fleet for the selected period.
            Locations are clusters of the actual GPS recorded at drop-off, each named after whichever pickup point most
            of its own students are assigned to — shown as "Unnamed location" when none of them have one set. Useful
            for spotting a stop that&apos;s consistently running late.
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
          <label htmlFor="dropoff-analytics-vehicle">Vehicle</label>
          <select id="dropoff-analytics-vehicle" value={vehicleFilter} onChange={(e) => setVehicleFilter(e.target.value)}>
            <option value="all">All vehicles</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>{v.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="dropoff-analytics-from">From</label>
          <DatePicker
            id="dropoff-analytics-from"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="dropoff-analytics-to">To</label>
          <DatePicker
            id="dropoff-analytics-to"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : !analytics || analytics.totalDropoffs === 0 ? (
        <p className="cell-muted">No drop-offs recorded for this period.</p>
      ) : (
        <>
          <div className="dashboard-grid">
            <div className="dashboard-card">
              <span className="dashboard-card-label">Total drop-offs</span>
              <p className="dashboard-card-main">{analytics.totalDropoffs}</p>
              <p className="dashboard-card-meta">{analytics.noLocationCount} with no location captured</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Fleet average time</span>
              <p className="dashboard-card-main">{formatMinutesAsTime(analytics.fleetAverageDropoffTimeMinutes)}</p>
              <p className="dashboard-card-meta">
                Range: {formatMinutesAsTime(analytics.earliestDropoffTimeMinutes)} – {formatMinutesAsTime(analytics.latestDropoffTimeMinutes)}
              </p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Busiest location</span>
              <p className="dashboard-card-main">{busiestLocation ? busiestLocation.count : '—'}</p>
              <p className="dashboard-card-meta">{busiestLocation ? `${busiestLocation.name} · avg ${formatMinutesAsTime(busiestLocation.avgTime)}` : 'No locations captured'}</p>
            </div>
            <div className="dashboard-card">
              <span className="dashboard-card-label">Quietest location</span>
              <p className="dashboard-card-main">{quietestLocation ? quietestLocation.count : '—'}</p>
              <p className="dashboard-card-meta">{quietestLocation ? `${quietestLocation.name} · avg ${formatMinutesAsTime(quietestLocation.avgTime)}` : 'No locations captured'}</p>
            </div>
          </div>

          <div className="chart-grid">
            <div className="chart-card chart-card-wide">
              <h3>Drop-offs by location</h3>
              {locationData.length === 0 ? <p className="cell-muted">No locations captured this period.</p> : (
                <>
                  <ResponsiveContainer width="100%" height={Math.max(180, locationData.length * 40)}>
                    <BarChart data={locationData} layout="vertical" margin={{
                      left: 8, right: 40,
                    }}
                    >
                      <CartesianGrid horizontal={false} stroke={chrome.grid} />
                      <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} allowDecimals={false} />
                      <YAxis type="category" dataKey="name" width={90} tick={{ fill: chrome.tick, fontSize: 12 }} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                      <Bar dataKey="count" name="Drop-offs" radius={[0, 4, 4, 0]}>
                        {locationData.map((entry, i) => (
                          <Cell key={entry.name} fill={categorical[i % categorical.length]} />
                        ))}
                        <LabelList dataKey="count" position="right" fill={chrome.tick} fontSize={11} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <table className="chart-data-table">
                    <thead><tr><th>Location</th><th>Drop-offs</th><th>Average time</th><th></th></tr></thead>
                    <tbody>
                      {locationData.map((l) => (
                        <tr key={l.name}>
                          <td>{l.name}</td>
                          <td>{l.count}</td>
                          <td>{formatMinutesAsTime(l.avgTime)}</td>
                          <td>
                            {mapUrl(l.lat, l.lng) && (
                              <a href={mapUrl(l.lat, l.lng)} target="_blank" rel="noreferrer">View on map</a>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>

            <div className="chart-card chart-card-wide">
              <h3>Drop-offs by vehicle</h3>
              {vehicleData.length === 0 ? <p className="cell-muted">No data.</p> : (
                <>
                  <ResponsiveContainer width="100%" height={Math.max(180, vehicleData.length * 40)}>
                    <BarChart data={vehicleData} layout="vertical" margin={{
                      left: 8, right: 40,
                    }}
                    >
                      <CartesianGrid horizontal={false} stroke={chrome.grid} />
                      <XAxis type="number" tick={{ fill: chrome.tick, fontSize: 12 }} allowDecimals={false} />
                      <YAxis type="category" dataKey="name" width={100} tick={{ fill: chrome.tick, fontSize: 12 }} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: chrome.grid }} />
                      <Bar dataKey="count" name="Drop-offs" fill={categorical[0]} radius={[0, 4, 4, 0]}>
                        <LabelList dataKey="count" position="right" fill={chrome.tick} fontSize={11} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <table className="chart-data-table">
                    <thead><tr><th>Vehicle</th><th>Drop-offs</th><th>Average time</th><th>Earliest</th><th>Latest</th></tr></thead>
                    <tbody>
                      {vehicleData.map((v) => (
                        <tr key={v.name}>
                          <td>{v.name}</td>
                          <td>{v.count}</td>
                          <td>{formatMinutesAsTime(v.avgTime)}</td>
                          <td>{formatMinutesAsTime(v.earliest)}</td>
                          <td>{formatMinutesAsTime(v.latest)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
