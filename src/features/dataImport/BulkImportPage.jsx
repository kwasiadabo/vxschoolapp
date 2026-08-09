import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { downloadImportTemplate, previewImport, confirmImport, cancelImport } from './api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { ChevronIcon, ImportIcon } from '../../app/AppLayout';

const TYPES = [
  {
    type: 'STUDENTS',
    title: 'Students',
    description: 'Bulk-add your current student roster — names, class, and parent/emergency contacts. Each row '
      + 'becomes a new student record and, if a class is given, an enrollment for the current academic year.',
    invalidates: ['students', 'student-class-assignments'],
  },
  {
    type: 'FEE_BALANCES',
    title: 'Fee Balances',
    description: "Record each student's current outstanding balance as an opening bill for this term — posts to "
      + 'the ledger like any other confirmed bill. Use this once, right after onboarding, instead of back-billing '
      + 'every past term individually.',
    invalidates: ['bills', 'student-ledger', 'debtors'],
  },
  {
    type: 'TRANSPORT_SUBSCRIBERS',
    title: 'Transport Subscribers',
    description: 'Subscribe existing students to an existing vehicle/pickup point. Set up vehicles and routes under '
      + 'Transport first — each row creates an active subscription billed the same way as one added manually.',
    invalidates: ['student-transport', 'vehicles'],
  },
];

function RowsReport({ rows, phase }) {
  return (
    <div className="table-scroll" style={{ maxHeight: 420 }}>
      <table>
        <thead>
          <tr>
            <th>Row</th>
            <th>Student</th>
            <th>Status</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const failed = phase === 'confirmed' ? row.outcome === 'FAILED' : row.errors.length > 0;
            const statusLabel = phase === 'confirmed'
              ? (row.outcome === 'COMMITTED' ? 'Imported' : 'Failed')
              : (row.errors.length > 0 ? 'Error' : 'Valid');
            const details = phase === 'confirmed' && row.outcome === 'FAILED'
              ? row.commitError
              : row.errors.join('; ');
            return (
              <tr key={row.rowNumber}>
                <td className="cell-muted">{row.rowNumber}</td>
                <td>{row.label}</td>
                <td className={failed ? 'cell-negative' : 'cell-positive'}>{statusLabel}</td>
                <td className="cell-muted">{details}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ImportSection({ type, title, description, invalidates }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [confirmResult, setConfirmResult] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const reset = () => {
    setFile(null);
    setPreview(null);
    setConfirmResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDownloadTemplate = async () => {
    setDownloading(true);
    try {
      await downloadImportTemplate(type);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to download the template.'));
    } finally {
      setDownloading(false);
    }
  };

  const previewMutation = useMutation({
    mutationFn: () => previewImport(type, file),
    onSuccess: (result) => {
      setPreview(result);
      setConfirmResult(null);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to read that file.')),
  });

  const confirmMutation = useMutation({
    mutationFn: () => confirmImport(preview.importBatchId),
    onSuccess: (result) => {
      setConfirmResult(result);
      invalidates.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
      toast.success(`Imported ${result.committedCount} of ${result.committedCount + result.failedCount} row${result.committedCount + result.failedCount === 1 ? '' : 's'}.`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to confirm the import.')),
  });

  const discardMutation = useMutation({
    mutationFn: () => cancelImport(preview.importBatchId),
    onSuccess: () => {
      reset();
      toast.success('Import discarded — nothing was saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to discard the import.')),
  });

  return (
    <div className="import-section-card">
      <h3>{title}</h3>
      <p className="dashboard-subhead">{description}</p>

      <div className="modal-actions" style={{ justifyContent: 'flex-start' }}>
        <button type="button" onClick={handleDownloadTemplate} disabled={downloading}>
          {downloading ? 'Downloading…' : 'Download template'}
        </button>
      </div>

      {!confirmResult && (
        <div className="modal-actions" style={{ justifyContent: 'flex-start', alignItems: 'center' }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.csv"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            disabled={previewMutation.isPending}
          />
          <button
            type="button"
            onClick={() => previewMutation.mutate()}
            disabled={!file || previewMutation.isPending}
          >
            {previewMutation.isPending ? 'Reading…' : 'Preview'}
          </button>
        </div>
      )}

      {preview && !confirmResult && (
        <>
          <p className="cell-muted">
            {preview.totalRows} row{preview.totalRows === 1 ? '' : 's'} read —{' '}
            <span className="cell-positive">{preview.validRowCount} valid</span>
            {preview.errorRowCount > 0 && (
              <>, <span className="cell-negative">{preview.errorRowCount} with errors (will be skipped)</span></>
            )}.
          </p>
          <RowsReport rows={preview.rows} phase="preview" />
          <div className="modal-actions">
            <button type="button" onClick={() => discardMutation.mutate()} disabled={discardMutation.isPending}>
              Discard
            </button>
            <button
              type="button"
              onClick={() => confirmMutation.mutate()}
              disabled={preview.validRowCount === 0 || confirmMutation.isPending}
            >
              {confirmMutation.isPending ? 'Importing…' : `Confirm import (${preview.validRowCount} row${preview.validRowCount === 1 ? '' : 's'})`}
            </button>
          </div>
        </>
      )}

      {confirmResult && (
        <>
          <p className="cell-muted">
            <span className="cell-positive">{confirmResult.committedCount} imported</span>
            {confirmResult.failedCount > 0 && (
              <>, <span className="cell-negative">{confirmResult.failedCount} failed</span></>
            )}.
          </p>
          <RowsReport rows={confirmResult.rows.filter((r) => r.outcome)} phase="confirmed" />
          <div className="modal-actions">
            <button type="button" onClick={reset}>Start another {title.toLowerCase()} import</button>
          </div>
        </>
      )}
    </div>
  );
}

export function BulkImportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><ImportIcon /></span>
        <div className="page-header-text">
          <h2>Bulk Data Import</h2>
          <p className="page-subhead">
            For onboarding a new school: bring in your existing student roster, fee balances, and transport
            subscribers from a spreadsheet. Download a template, fill it in Excel (or export a Google Sheet to
            .xlsx/.csv), upload it, review the report, then confirm. Rows with errors are shown but skipped — only
            valid rows get imported when you confirm.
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

      {TYPES.map((section) => (
        <ImportSection key={section.type} {...section} />
      ))}
    </div>
  );
}
