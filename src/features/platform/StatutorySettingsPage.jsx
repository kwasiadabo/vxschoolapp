import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchPlatformStatutorySettings, setSsnitRate, setPayeTaxBands } from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, SetupIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];
const todayIso = () => new Date().toISOString().slice(0, 10);
const emptyBandRow = () => ({ upToPesewas: '', ratePercent: '' });

// Platform-wide, SUPER_ADMIN-only editing of SSNIT/PAYE — see
// backend/src/modules/platform/service.js. "Editing" always inserts a new
// row with a fresh effectiveFrom date rather than mutating an existing
// one, so a change here never retroactively alters a payslip that was
// already computed under the old rate; every school's read-only view
// (payroll/StatutorySettingsPage.jsx) simply reflects whatever is latest.
export function PlatformStatutorySettingsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['platform', 'statutory-settings'],
    queryFn: fetchPlatformStatutorySettings,
  });

  const [showSsnitForm, setShowSsnitForm] = useState(false);
  const [ssnitForm, setSsnitForm] = useState({ employeeRatePercent: '', employerRatePercent: '', effectiveFrom: todayIso() });

  const [showBandsForm, setShowBandsForm] = useState(false);
  const [bandEffectiveFrom, setBandEffectiveFrom] = useState(todayIso());
  const [bandRows, setBandRows] = useState([emptyBandRow()]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['platform', 'statutory-settings'] });

  const ssnitMutation = useMutation({
    mutationFn: setSsnitRate,
    onSuccess: () => {
      invalidate();
      setShowSsnitForm(false);
      setSsnitForm({ employeeRatePercent: '', employerRatePercent: '', effectiveFrom: todayIso() });
      toast.success('New SSNIT rate saved — applies to every school’s payroll from this date forward.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save SSNIT rate.')),
  });

  const bandsMutation = useMutation({
    mutationFn: setPayeTaxBands,
    onSuccess: () => {
      invalidate();
      setShowBandsForm(false);
      setBandRows([emptyBandRow()]);
      toast.success('New PAYE tax bands saved — apply to every school’s payroll from this date forward.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save PAYE tax bands.')),
  });

  const handleSsnitSubmit = (e) => {
    e.preventDefault();
    const employeeRatePercent = Number(ssnitForm.employeeRatePercent);
    const employerRatePercent = Number(ssnitForm.employerRatePercent);
    if (!ssnitForm.effectiveFrom || Number.isNaN(employeeRatePercent) || Number.isNaN(employerRatePercent)) return;
    ssnitMutation.mutate({ employeeRatePercent, employerRatePercent, effectiveFrom: ssnitForm.effectiveFrom });
  };

  const addBandRow = () => setBandRows((prev) => [...prev, emptyBandRow()]);
  const updateBandRow = (index, patch) => setBandRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  const removeBandRow = (index) => setBandRows((prev) => prev.filter((_, i) => i !== index));

  const handleBandsSubmit = (e) => {
    e.preventDefault();
    if (!bandEffectiveFrom || bandRows.length === 0) return;
    const bands = bandRows.map((row, i) => ({
      ratePercent: Number(row.ratePercent),
      upToPesewas: i === bandRows.length - 1 && row.upToPesewas === '' ? null : Math.round(Number(row.upToPesewas) * 100),
    }));
    if (bands.some((b) => Number.isNaN(b.ratePercent))) {
      toast.error('Every band needs a rate.');
      return;
    }
    bandsMutation.mutate({ effectiveFrom: bandEffectiveFrom, bands });
  };

  const ssnitRates = data?.ssnitRates ?? EMPTY_ARRAY;
  const bandSets = data?.payeTaxBandSets ?? EMPTY_ARRAY;

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><SetupIcon /></span>
        <div className="page-header-text">
          <h2>Statutory Settings</h2>
          <p className="page-subhead">
            SSNIT contribution rates and PAYE income tax bands — platform-wide, national numbers shared by every
            school&apos;s payroll. Saving a change here creates a new version effective from a chosen date;
            already-paid payroll runs keep whatever rate was active when they ran. Every school sees this same read-only
            page under Payroll → Statutory Settings.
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
          <PageCard>
            <PageCard.Header>
              <h4>SSNIT Contributions</h4>
              <button type="button" onClick={() => setShowSsnitForm((v) => !v)}>
                {showSsnitForm ? 'Cancel' : 'Add new rate'}
              </button>
            </PageCard.Header>

            <PageCard.Body>
              {showSsnitForm && (
                <form className="inline-form" onSubmit={handleSsnitSubmit}>
                  <div className="form-field">
                    <label htmlFor="ssnit-employee">Employee rate (%)</label>
                    <input
                      id="ssnit-employee"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={ssnitForm.employeeRatePercent}
                      onChange={(e) => setSsnitForm({ ...ssnitForm, employeeRatePercent: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="ssnit-employer">Employer rate (%)</label>
                    <input
                      id="ssnit-employer"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={ssnitForm.employerRatePercent}
                      onChange={(e) => setSsnitForm({ ...ssnitForm, employerRatePercent: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="ssnit-effective">Effective from</label>
                    <DatePicker
                      id="ssnit-effective"
                      value={ssnitForm.effectiveFrom}
                      onChange={(e) => setSsnitForm({ ...ssnitForm, effectiveFrom: e.target.value })}
                      required
                    />
                  </div>
                  <button type="submit" disabled={ssnitMutation.isPending}>
                    {ssnitMutation.isPending ? 'Saving…' : 'Save rate'}
                  </button>
                </form>
              )}

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th className="cell-amount">Employee</th>
                      <th className="cell-amount">Employer</th>
                      <th className="cell-amount">Total</th>
                      <th>Effective from</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ssnitRates.map((rate, index) => (
                      <tr key={rate.id}>
                        <td className="cell-muted">{index + 1}</td>
                        <td className="cell-amount">{rate.employeeRatePercent}%</td>
                        <td className="cell-amount">{rate.employerRatePercent}%</td>
                        <td className="cell-amount">{rate.employeeRatePercent + rate.employerRatePercent}%</td>
                        <td>{formatDate(rate.effectiveFrom)}</td>
                        <td>
                          <span className={`badge ${rate.isActive ? 'badge-status-active' : 'badge-status-withdrawn'}`}>
                            {rate.isActive ? 'Active' : 'Superseded'}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {ssnitRates.length === 0 && (
                      <tr><td colSpan={6} className="cell-muted">No SSNIT rate set yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </PageCard.Body>
          </PageCard>

          <PageCard>
            <PageCard.Header>
              <h4>PAYE Tax Bands</h4>
              <button type="button" onClick={() => setShowBandsForm((v) => !v)}>
                {showBandsForm ? 'Cancel' : 'Add new band set'}
              </button>
            </PageCard.Header>

            <PageCard.Body>
              {showBandsForm && (
                <form className="modal-form" onSubmit={handleBandsSubmit}>
                  <div className="form-field">
                    <label htmlFor="bands-effective">Effective from</label>
                    <DatePicker
                      id="bands-effective"
                      value={bandEffectiveFrom}
                      onChange={(e) => setBandEffectiveFrom(e.target.value)}
                      required
                    />
                  </div>

                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr><th>Band</th><th>Up to (GH₵/month)</th><th className="cell-amount">Rate (%)</th><th></th></tr>
                      </thead>
                      <tbody>
                        {bandRows.map((row, index) => (
                          // eslint-disable-next-line react/no-array-index-key
                          <tr key={index}>
                            <td>{index + 1}</td>
                            <td>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder={index === bandRows.length - 1 ? 'No upper limit' : 'GH₵'}
                                value={row.upToPesewas}
                                onChange={(e) => updateBandRow(index, { upToPesewas: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="0.01"
                                value={row.ratePercent}
                                onChange={(e) => updateBandRow(index, { ratePercent: e.target.value })}
                                required
                              />
                            </td>
                            <td>
                              <button type="button" onClick={() => removeBandRow(index)} disabled={bandRows.length === 1}>
                                Remove
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="modal-actions">
                    <button type="button" onClick={addBandRow}>Add band</button>
                    <button type="submit" disabled={bandsMutation.isPending}>
                      {bandsMutation.isPending ? 'Saving…' : 'Save band set'}
                    </button>
                  </div>
                </form>
              )}

              {bandSets.map((set) => (
                <div key={set.effectiveFrom} className="table-scroll">
                  <div className="report-preview-toolbar">
                    <strong>Effective {formatDate(set.effectiveFrom)}</strong>
                    <span className={`badge ${set.isActive ? 'badge-status-active' : 'badge-status-withdrawn'}`}>
                      {set.isActive ? 'Active' : 'Superseded'}
                    </span>
                  </div>
                  <table>
                    <thead>
                      <tr><th>#</th><th>Band</th><th>Up to</th><th className="cell-amount">Rate</th></tr>
                    </thead>
                    <tbody>
                      {set.bands.map((band, index) => (
                        <tr key={band.id}>
                          <td className="cell-muted">{index + 1}</td>
                          <td>{band.bandOrder}</td>
                          <td>{band.upToPesewas ? formatGHS(Number(band.upToPesewas)) : 'No upper limit'}</td>
                          <td className="cell-amount">{band.ratePercent}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
              {bandSets.length === 0 && <p className="cell-muted">No PAYE tax bands seeded yet.</p>}
            </PageCard.Body>
          </PageCard>
        </>
      )}
    </div>
  );
}
