import { useQuery } from '@tanstack/react-query';
import { fetchStatutorySettings } from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { getErrorMessage } from '../../lib/errorMessage';
import { useState } from 'react';
import { ChevronIcon, SetupIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

// Read-only view of where SSNIT and PAYE tax are configured for payroll —
// both are platform-level, versioned data (models/ssnitrate.js,
// models/payetaxband.js) shared by every school. Not editable from here: a
// rate change is made once, platform-wide, from the SUPER_ADMIN-only
// Statutory Settings screen under /platform (see
// modules/platform/service.js#setSsnitRate/setPayeTaxBands), not per-tenant.
export function StatutorySettingsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['statutory-settings'],
    queryFn: fetchStatutorySettings,
  });
  const bands = data?.payeTaxBands ?? EMPTY_ARRAY;

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><SetupIcon /></span>
        <div className="page-header-text">
          <h2>Statutory Settings</h2>
          <p className="page-subhead">
            Where SSNIT contributions and PAYE income tax are configured for every payroll run. These are national rates
            set by SSNIT/the Ghana Revenue Authority, not something each school configures individually — this page is
            read-only; a VX School platform admin updates the rates here for every school at once.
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

      {isLoading ? <p>Loading…</p> : isError ? (
        <p className="form-error">{getErrorMessage(error, 'Failed to load statutory settings.')}</p>
      ) : (
        <>
          <div className="ledger-section ledger-section-flush">
            <h4>SSNIT Contributions</h4>
            <p className="cell-muted">
              Applied to basic salary only (not total gross with allowances), per standard Ghanaian payroll practice.
            </p>
            <div className="report-summary-grid">
              <div className="report-stat">
                <span className="report-stat-label">Employee contribution</span>
                <span className="report-stat-value">{data.ssnit.employeeRatePercent}%</span>
              </div>
              <div className="report-stat">
                <span className="report-stat-label">Employer contribution</span>
                <span className="report-stat-value">{data.ssnit.employerRatePercent}%</span>
              </div>
              <div className="report-stat">
                <span className="report-stat-label">Total</span>
                <span className="report-stat-value">{data.ssnit.employeeRatePercent + data.ssnit.employerRatePercent}%</span>
              </div>
              <div className="report-stat">
                <span className="report-stat-label">Effective from</span>
                <span className="report-stat-value">{data.ssnit.effectiveFrom ? formatDate(data.ssnit.effectiveFrom) : '—'}</span>
              </div>
            </div>
          </div>

          <div className="ledger-section">
            <h4>PAYE Tax Bands</h4>
            <p className="cell-muted">
              Graduated monthly bands applied to each staff member&apos;s taxable income (basic salary plus taxable
              allowances). Seeded platform-wide — a rate change ships as a new seeder row with a fresh
              &quot;effective from&quot; date, never an edit to these ones.
            </p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>#</th><th>Band</th><th>Up to</th><th className="cell-amount">Rate</th><th>Effective from</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {bands.map((band, index) => (
                    <tr key={band.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{band.bandOrder}</td>
                      <td>{band.upToPesewas ? formatGHS(Number(band.upToPesewas)) : 'No upper limit'}</td>
                      <td className="cell-amount">{band.ratePercent}%</td>
                      <td>{formatDate(band.effectiveFrom)}</td>
                      <td>
                        <span className={`badge ${band.isActive ? 'badge-status-active' : 'badge-status-withdrawn'}`}>
                          {band.isActive ? 'Active' : 'Superseded'}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {bands.length === 0 && (
                    <tr><td colSpan={6} className="cell-muted">No PAYE tax bands seeded yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
