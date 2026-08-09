import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchFixedAssets, createFixedAsset, disposeFixedAsset, runDepreciation,
} from './api';
import { CashAccountSelect } from '../accounting/CashAccountSelect';
import { DatePicker } from '../../components/DatePicker';
import { generateAccountingReportPdf, formatAmount } from '../accounting/reportPdf';
import { printReport, useClearPrintClassAfterPrint } from '../accounting/usePrintDocument';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { exportRowsAsCsv } from '../../lib/exportCsv';
import { CloseIcon, FixedAssetsIcon, ChevronIcon } from '../../app/AppLayout';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';

const EMPTY_ARRAY = [];
const CATEGORY_LABELS = {
  LAND: 'Land',
  BUILDING: 'Buildings',
  FURNITURE_FIXTURES: 'Furniture & Fittings',
  OFFICE_EQUIPMENT: 'Office Equipment',
  ICT_EQUIPMENT: 'ICT Equipment',
  MOTOR_VEHICLE: 'Motor Vehicles',
  OTHER: 'Other',
};

const emptyAssetForm = {
  name: '', category: 'OFFICE_EQUIPMENT', acquisitionDate: new Date().toISOString().slice(0, 10), cost: '', residualValue: '', usefulLifeMonths: '', cashAccountId: '',
};
const emptyDisposalForm = { disposalDate: new Date().toISOString().slice(0, 10), disposalProceeds: '', cashAccountId: '' };
const emptyDepreciationForm = {
  periodLabel: '', periodStart: '', periodEnd: '',
};

// The asset register — every fixed asset the school owns, its depreciation
// schedule, and disposal history. "Run depreciation" computes and posts one
// period's charge for every active, depreciable asset at once.
export function FixedAssetsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [assetForm, setAssetForm] = useState(emptyAssetForm);
  const [disposingAsset, setDisposingAsset] = useState(null);
  const [disposalForm, setDisposalForm] = useState(emptyDisposalForm);
  const [showDepreciationForm, setShowDepreciationForm] = useState(false);
  const [depreciationForm, setDepreciationForm] = useState(emptyDepreciationForm);

  useClearPrintClassAfterPrint();

  const { data: assets = EMPTY_ARRAY, isLoading, isError, error } = useQuery({ queryKey: ['fixed-assets'], queryFn: () => fetchFixedAssets() });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['fixed-assets'] });

  const createMutation = useMutation({
    mutationFn: createFixedAsset,
    onSuccess: () => {
      invalidate();
      setShowForm(false);
      setAssetForm(emptyAssetForm);
      toast.success('Fixed asset recorded.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to record fixed asset.')),
  });

  const disposeMutation = useMutation({
    mutationFn: ({ id, payload }) => disposeFixedAsset(id, payload),
    onSuccess: () => {
      invalidate();
      setDisposingAsset(null);
      setDisposalForm(emptyDisposalForm);
      toast.success('Asset disposed.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to dispose asset.')),
  });

  const depreciationMutation = useMutation({
    mutationFn: runDepreciation,
    onSuccess: (result) => {
      invalidate();
      setShowDepreciationForm(false);
      setDepreciationForm(emptyDepreciationForm);
      toast.success(`Depreciation posted for ${result.entries.length} asset(s).`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to run depreciation.')),
  });

  const handleCreate = (e) => {
    e.preventDefault();
    if (!assetForm.name.trim() || !assetForm.cost || !assetForm.cashAccountId) return;
    createMutation.mutate({
      name: assetForm.name.trim(),
      category: assetForm.category,
      acquisitionDate: assetForm.acquisitionDate,
      costPesewas: Math.round(Number(assetForm.cost) * 100),
      residualValuePesewas: assetForm.residualValue ? Math.round(Number(assetForm.residualValue) * 100) : 0,
      usefulLifeMonths: assetForm.category === 'LAND' ? undefined : Number(assetForm.usefulLifeMonths),
      cashAccountId: assetForm.cashAccountId,
    });
  };

  const handleDispose = async (e) => {
    e.preventDefault();
    const ok = await confirm({
      title: 'Dispose this asset?',
      message: `Mark "${disposingAsset.name}" as disposed? This cannot be undone.`,
      confirmLabel: 'Dispose',
      tone: 'danger',
    });
    if (!ok) return;
    disposeMutation.mutate({
      id: disposingAsset.id,
      payload: {
        disposalDate: disposalForm.disposalDate,
        disposalProceedsPesewas: disposalForm.disposalProceeds ? Math.round(Number(disposalForm.disposalProceeds) * 100) : 0,
        cashAccountId: disposalForm.cashAccountId || undefined,
      },
    });
  };

  const handleRunDepreciation = (e) => {
    e.preventDefault();
    if (!depreciationForm.periodLabel.trim() || !depreciationForm.periodStart || !depreciationForm.periodEnd) return;
    depreciationMutation.mutate(depreciationForm);
  };

  const handleExportCsv = () => exportRowsAsCsv({
    filename: 'fixed-asset-register',
    columns: [
      { label: 'Code', accessor: (a) => a.assetCode },
      { label: 'Name', accessor: (a) => a.name },
      { label: 'Category', accessor: (a) => CATEGORY_LABELS[a.category] },
      { label: 'Cost (GHS)', accessor: (a) => (a.costPesewas / 100).toFixed(2) },
      { label: 'Acquired', accessor: (a) => a.acquisitionDate },
      { label: 'Status', accessor: (a) => a.status },
    ],
    rows: assets,
  });

  const handleDownload = async () => {
    const logoUrl = user?.schoolLogoUrl || null;
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateAccountingReportPdf({
        title: 'Fixed Asset Register',
        schoolName: user?.schoolName,
        logoDataUrl,
        scopeLines: [`${assets.length} assets`],
        sections: [{
          head: [['Code', 'Name', 'Category', 'Cost', 'Acquired', 'Status']],
          rows: assets.map((a) => [
            a.assetCode, a.name, CATEGORY_LABELS[a.category], formatAmount(a.costPesewas),
            formatDate(a.acquisitionDate), a.status === 'ACTIVE' ? 'Active' : 'Disposed',
          ]),
          columnStyles: { 3: { halign: 'right' } },
        }],
        filenameParts: ['fixed-asset-register'],
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    }
  };

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><FixedAssetsIcon /></span>
        <div>
          <h2>Fixed Assets</h2>
          <p className="page-subhead">
            The school&apos;s asset register — buildings, furniture, ICT equipment, vehicles. Depreciation posts
            straight-line, once per period, across every active depreciable asset. Land is the one category that&apos;s
            never depreciated; every other category requires a useful life in months before it can be added.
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
          <button type="button" onClick={() => setShowDepreciationForm((v) => !v)}>
            {showDepreciationForm ? 'Cancel' : 'Run depreciation'}
          </button>
          <button type="button" onClick={() => setShowForm((v) => !v)}>
            {showForm ? 'Cancel' : 'New asset'}
          </button>
        </div>
      </div>

      {showDepreciationForm && (
        <form className="inline-form" onSubmit={handleRunDepreciation}>
          <div className="form-field">
            <label htmlFor="dep-label">Period label</label>
            <input
              id="dep-label"
              placeholder="e.g. 2026-07"
              value={depreciationForm.periodLabel}
              onChange={(e) => setDepreciationForm({ ...depreciationForm, periodLabel: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label htmlFor="dep-start">Period start</label>
            <DatePicker id="dep-start" value={depreciationForm.periodStart} onChange={(e) => setDepreciationForm({ ...depreciationForm, periodStart: e.target.value })} />
          </div>
          <div className="form-field">
            <label htmlFor="dep-end">Period end</label>
            <DatePicker id="dep-end" value={depreciationForm.periodEnd} onChange={(e) => setDepreciationForm({ ...depreciationForm, periodEnd: e.target.value })} />
          </div>
          <button type="submit" disabled={depreciationMutation.isPending}>
            {depreciationMutation.isPending ? 'Running…' : 'Run'}
          </button>
        </form>
      )}

      {showForm && (
        <form className="modal-form modal-form-grid" onSubmit={handleCreate}>
          <div className="form-field">
            <label htmlFor="asset-name">Name</label>
            <input id="asset-name" value={assetForm.name} onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })} />
          </div>
          <div className="form-field">
            <label htmlFor="asset-category">Category</label>
            <select id="asset-category" value={assetForm.category} onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value })}>
              {Object.entries(CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="asset-date">Acquisition date</label>
            <DatePicker id="asset-date" value={assetForm.acquisitionDate} onChange={(e) => setAssetForm({ ...assetForm, acquisitionDate: e.target.value })} />
          </div>
          <div className="form-field">
            <label htmlFor="asset-cost">Cost (GH₵)</label>
            <input id="asset-cost" type="number" min="0" step="0.01" value={assetForm.cost} onChange={(e) => setAssetForm({ ...assetForm, cost: e.target.value })} />
          </div>
          <div className="form-field">
            <label htmlFor="asset-residual">Residual value (GH₵)</label>
            <input id="asset-residual" type="number" min="0" step="0.01" value={assetForm.residualValue} onChange={(e) => setAssetForm({ ...assetForm, residualValue: e.target.value })} />
          </div>
          {assetForm.category !== 'LAND' && (
            <div className="form-field">
              <label htmlFor="asset-life">Useful life (months)</label>
              <input id="asset-life" type="number" min="1" value={assetForm.usefulLifeMonths} onChange={(e) => setAssetForm({ ...assetForm, usefulLifeMonths: e.target.value })} />
            </div>
          )}
          <div className="form-field">
            <label htmlFor="asset-cash-account">Paid from</label>
            <CashAccountSelect id="asset-cash-account" value={assetForm.cashAccountId} onChange={(cashAccountId) => setAssetForm({ ...assetForm, cashAccountId })} />
          </div>
          <div className="modal-actions">
            <button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving…' : 'Record asset'}
            </button>
          </div>
        </form>
      )}

      {isLoading ? <p>Loading…</p> : isError ? (
        <p className="form-error">{getErrorMessage(error, 'Failed to load the fixed asset register.')}</p>
      ) : (
        <>
          <div className="report-preview-toolbar">
            <span />
            <div className="row-actions">
              <button type="button" onClick={printReport}>Print</button>
              <button type="button" onClick={handleExportCsv}>Export CSV</button>
              <button type="button" onClick={handleDownload}>Download PDF</button>
            </div>
          </div>
          <div className="report-print-area">
            <div className="report-document">
              <div className="report-document-header">
                <div>
                  <p className="report-document-school">{user?.schoolName || 'School'}</p>
                  <h3 className="report-document-title">Fixed Asset Register</h3>
                </div>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>#</th><th>Code</th><th>Name</th><th>Category</th><th className="cell-amount">Cost</th><th>Acquired</th><th>Status</th><th></th></tr>
                  </thead>
                  <tbody>
                    {assets.map((asset, index) => (
                      <tr key={asset.id}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>{asset.assetCode}</td>
                        <td>{asset.name}</td>
                        <td className="cell-muted">{CATEGORY_LABELS[asset.category]}</td>
                        <td className="cell-amount">{formatGHS(asset.costPesewas)}</td>
                        <td>{formatDate(asset.acquisitionDate)}</td>
                        <td>
                          <span className={`badge ${asset.status === 'ACTIVE' ? 'badge-status-active' : 'badge-status-withdrawn'}`}>
                            {asset.status === 'ACTIVE' ? 'Active' : 'Disposed'}
                          </span>
                        </td>
                        <td>
                          {asset.status === 'ACTIVE' && (
                            <div className="row-actions">
                              <button
                                type="button"
                                className="row-icon-btn row-icon-btn-void"
                                onClick={() => setDisposingAsset(asset)}
                                aria-label={`Dispose ${asset.name}`}
                                title="Dispose"
                              >
                                <CloseIcon />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                    {assets.length === 0 && (
                      <tr><td colSpan={8} className="cell-muted">No fixed assets recorded yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="report-document-footer">
                <span>Generated {formatDateTime(new Date())}</span>
              </div>
            </div>
          </div>
        </>
      )}

      {disposingAsset && (
        <div className="ledger-section">
          <h4>Dispose — {disposingAsset.name}</h4>
          <form className="modal-form modal-form-grid" onSubmit={handleDispose}>
            <div className="form-field">
              <label htmlFor="disposal-date">Disposal date</label>
              <DatePicker id="disposal-date" value={disposalForm.disposalDate} onChange={(e) => setDisposalForm({ ...disposalForm, disposalDate: e.target.value })} />
            </div>
            <div className="form-field">
              <label htmlFor="disposal-proceeds">Proceeds (GH₵, optional)</label>
              <input id="disposal-proceeds" type="number" min="0" step="0.01" value={disposalForm.disposalProceeds} onChange={(e) => setDisposalForm({ ...disposalForm, disposalProceeds: e.target.value })} />
            </div>
            {Number(disposalForm.disposalProceeds) > 0 && (
              <div className="form-field">
                <label htmlFor="disposal-cash-account">Proceeds received into</label>
                <CashAccountSelect id="disposal-cash-account" value={disposalForm.cashAccountId} onChange={(cashAccountId) => setDisposalForm({ ...disposalForm, cashAccountId })} />
              </div>
            )}
            <div className="modal-actions">
              <button type="button" onClick={() => setDisposingAsset(null)}>Cancel</button>
              <button type="submit" disabled={disposeMutation.isPending}>
                {disposeMutation.isPending ? 'Saving…' : 'Confirm disposal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
