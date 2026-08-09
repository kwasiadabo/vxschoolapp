import { Fragment, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAccounts, fetchJournalEntries, createJournalEntry } from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { exportRowsAsCsv } from '../../lib/exportCsv';
import { generateAccountingReportPdf } from './reportPdf';
import { printReport, useClearPrintClassAfterPrint } from './usePrintDocument';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { useAuth } from '../../store/AuthContext';
import { ChevronIcon, NotebookIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];

const SOURCE_TYPES = [
  'BILL_CONFIRMATION', 'BILL_PAYMENT', 'ADMISSION_PAYMENT', 'LEVY_PAYMENT',
  'EXPENSE_APPROVAL', 'EXPENSE_PAYMENT', 'CASH_TRANSFER', 'PAYROLL_ACCRUAL',
  'PAYROLL_PAYMENT', 'STATUTORY_REMITTANCE', 'ASSET_PURCHASE', 'DEPRECIATION',
  'ASSET_DISPOSAL', 'MANUAL', 'OPENING_BALANCE', 'PERIOD_CLOSE',
];

const emptyLine = { accountId: '', direction: 'DEBIT', amount: '' };

const emptyForm = {
  entryDate: new Date().toISOString().slice(0, 10),
  description: '',
  lines: [{ ...emptyLine }, { ...emptyLine }],
};

const emptyFilters = {
  from: '', to: '', sourceType: 'all', accountId: 'all',
};

const PAGE_SIZE = 25;

function sourceLabel(sourceType) {
  return sourceType.replaceAll('_', ' ');
}

// The Journal Register — the audit trail of every posted transaction,
// whether auto-posted from a fee/levy/expense/payroll transaction or entered
// manually here. Manual entries are the escape hatch for anything with no
// natural home in the other modules (bank charges, opening-balance
// corrections, adjustments).
export function JournalEntriesPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState(null);

  useClearPrintClassAfterPrint();

  const { data: accounts = EMPTY_ARRAY } = useQuery({ queryKey: ['accounts'], queryFn: () => fetchAccounts() });

  const queryParams = {
    from: filters.from || undefined,
    to: filters.to || undefined,
    sourceType: filters.sourceType !== 'all' ? filters.sourceType : undefined,
    accountId: filters.accountId !== 'all' ? filters.accountId : undefined,
    page,
    pageSize: PAGE_SIZE,
  };

  const { data: register, isLoading, isError, error } = useQuery({
    queryKey: ['journal-entries', queryParams],
    queryFn: () => fetchJournalEntries(queryParams),
  });
  const entries = register?.entries ?? EMPTY_ARRAY;
  const total = register?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const setFilter = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  };

  const hasActiveFilters = filters.from || filters.to || filters.sourceType !== 'all' || filters.accountId !== 'all';

  const totalDebit = useMemo(
    () => form.lines.reduce((sum, l) => sum + (l.direction === 'DEBIT' ? Number(l.amount) || 0 : 0), 0),
    [form.lines],
  );
  const totalCredit = useMemo(
    () => form.lines.reduce((sum, l) => sum + (l.direction === 'CREDIT' ? Number(l.amount) || 0 : 0), 0),
    [form.lines],
  );
  const isBalanced = totalDebit > 0 && totalDebit === totalCredit;

  const createMutation = useMutation({
    mutationFn: (payload) => createJournalEntry(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['journal-entries'] });
      setForm(emptyForm);
      setShowForm(false);
      toast.success('Journal entry posted.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to post journal entry.')),
  });

  const updateLine = (index, patch) => {
    setForm((prev) => ({
      ...prev,
      lines: prev.lines.map((l, i) => (i === index ? { ...l, ...patch } : l)),
    }));
  };

  const addLine = () => setForm((prev) => ({ ...prev, lines: [...prev.lines, { ...emptyLine }] }));
  const removeLine = (index) => setForm((prev) => ({ ...prev, lines: prev.lines.filter((_, i) => i !== index) }));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isBalanced) return;
    createMutation.mutate({
      entryDate: form.entryDate,
      description: form.description,
      lines: form.lines
        .filter((l) => l.accountId && Number(l.amount) > 0)
        .map((l) => ({
          accountId: l.accountId,
          debitPesewas: l.direction === 'DEBIT' ? Math.round(Number(l.amount) * 100) : 0,
          creditPesewas: l.direction === 'CREDIT' ? Math.round(Number(l.amount) * 100) : 0,
        })),
    });
  };

  const handleExportCsv = () => exportRowsAsCsv({
    filename: 'journal-register',
    columns: [
      { label: 'Entry #', accessor: (e) => e.entryNumber },
      { label: 'Date', accessor: (e) => e.entryDate },
      { label: 'Description', accessor: (e) => e.description },
      { label: 'Source', accessor: (e) => e.sourceType },
      { label: 'Recorded by', accessor: (e) => e.createdBy?.fullName || '' },
      { label: 'Status', accessor: (e) => e.status },
    ],
    rows: entries,
  });

  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async () => {
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateAccountingReportPdf({
        title: 'Journal Register',
        schoolName: user?.schoolName,
        logoDataUrl,
        scopeLines: [`${total} entries${hasActiveFilters ? ' (filtered)' : ''}`],
        sections: [{
          head: [['Entry #', 'Date', 'Description', 'Source', 'Recorded by', 'Status']],
          rows: entries.map((e) => [
            e.entryNumber, e.entryDate, e.description, sourceLabel(e.sourceType), e.createdBy?.fullName || '—',
            e.status === 'REVERSED' ? 'Reversed' : 'Posted',
          ]),
        }],
        filenameParts: ['journal-register'],
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    }
  };

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><NotebookIcon /></span>
        <div>
          <h2>Journal Entries</h2>
          <p className="page-subhead">
            The audit trail of every posted transaction in the general ledger — who recorded it, which accounts moved,
            and by how much. Entries from bill/levy/admission payments, expenses, and payroll post here automatically —
            use &quot;New manual entry&quot; only for adjustments with no natural home elsewhere. Every entry must
            balance — total debits equal total credits — before it can be saved.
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

      {showForm && (
        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="modal-form-grid">
            <div className="form-field">
              <label htmlFor="je-date">Date</label>
              <DatePicker
                id="je-date"
                value={form.entryDate}
                onChange={(e) => setForm({ ...form, entryDate: e.target.value })}
                required
              />
            </div>
            <div className="form-field form-field-span-2">
              <label htmlFor="je-description">Description</label>
              <input
                id="je-description"
                placeholder="e.g. Bank charges for July"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>#</th><th>Account</th><th>Dr / Cr</th><th>Amount (GH₵)</th><th></th></tr>
              </thead>
              <tbody>
                {form.lines.map((line, index) => (
                  // eslint-disable-next-line react/no-array-index-key
                  <tr key={index}>
                    <td className="cell-muted">{index + 1}</td>
                    <td>
                      <select
                        className="account-select"
                        value={line.accountId}
                        onChange={(e) => updateLine(index, { accountId: e.target.value })}
                      >
                        <option value="">Select account…</option>
                        {accounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
                      </select>
                    </td>
                    <td>
                      <select value={line.direction} onChange={(e) => updateLine(index, { direction: e.target.value })}>
                        <option value="DEBIT">Debit</option>
                        <option value="CREDIT">Credit</option>
                      </select>
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.amount}
                        onChange={(e) => updateLine(index, { amount: e.target.value })}
                      />
                    </td>
                    <td>
                      {form.lines.length > 2 && (
                        <button type="button" onClick={() => removeLine(index)}>Remove</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="modal-actions">
            <button type="button" onClick={addLine}>Add line</button>
            <span className={isBalanced ? 'amount-positive' : 'form-error'}>
              Debit {formatGHS(totalDebit * 100)} · Credit {formatGHS(totalCredit * 100)}
              {!isBalanced && ' — must balance before posting'}
            </span>
            <button type="submit" disabled={createMutation.isPending || !isBalanced || !form.description.trim()}>
              {createMutation.isPending ? 'Posting…' : 'Post entry'}
            </button>
          </div>
        </form>
      )}

      <div className="table-toolbar">
        <div className="form-field">
          <label htmlFor="je-filter-from">From</label>
          <DatePicker id="je-filter-from" value={filters.from} onChange={(e) => setFilter({ from: e.target.value })} />
        </div>
        <div className="form-field">
          <label htmlFor="je-filter-to">To</label>
          <DatePicker id="je-filter-to" value={filters.to} onChange={(e) => setFilter({ to: e.target.value })} />
        </div>
        <select value={filters.sourceType} onChange={(e) => setFilter({ sourceType: e.target.value })}>
          <option value="all">All sources</option>
          {SOURCE_TYPES.map((s) => <option key={s} value={s}>{sourceLabel(s)}</option>)}
        </select>
        <select value={filters.accountId} onChange={(e) => setFilter({ accountId: e.target.value })}>
          <option value="all">All accounts</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
        </select>
        {hasActiveFilters && (
          <button type="button" onClick={() => setFilter(emptyFilters)}>Clear filters</button>
        )}
        <div className="table-toolbar-actions">
          <button type="button" onClick={() => setShowForm((v) => !v)}>
            {showForm ? 'Cancel' : 'New manual entry'}
          </button>
        </div>
      </div>

      {isLoading ? <p>Loading…</p> : isError ? (
        <p className="form-error">{getErrorMessage(error, 'Failed to load the journal register.')}</p>
      ) : (
        <>
          <div className="report-preview-toolbar">
            <p className="cell-muted">
              {total === 0 ? 'No entries' : `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, total)} of ${total}`}
            </p>
            <div className="row-actions">
              <button type="button" onClick={printReport}>Print</button>
              <button type="button" onClick={handleExportCsv}>Export CSV</button>
              <button type="button" onClick={handleDownload}>Download PDF</button>
            </div>
          </div>
          <div className="report-print-area">
            <div className="report-document">
              <div className="report-document-header">
                {logoUrl && <img src={logoUrl} alt="" className="report-document-logo" />}
                <div>
                  <p className="report-document-school">{user?.schoolName || 'School'}</p>
                  <h3 className="report-document-title">Journal Register</h3>
                  {hasActiveFilters && (
                    <p className="report-document-scope">
                      {[filters.from && `From ${formatDate(filters.from)}`, filters.to && `To ${formatDate(filters.to)}`,
                        filters.sourceType !== 'all' && sourceLabel(filters.sourceType),
                        filters.accountId !== 'all' && accounts.find((a) => a.id === filters.accountId)?.name]
                        .filter(Boolean).join('  ·  ')}
                    </p>
                  )}
                </div>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>#</th><th>Entry #</th><th>Date</th><th>Description</th><th>Source</th>
                      <th>Recorded by</th><th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry, index) => (
                      <Fragment key={entry.id}>
                        <tr
                          className="clickable-row"
                          onClick={() => setExpandedId(expandedId === entry.id ? null : entry.id)}
                        >
                          <td className="cell-muted">{(page - 1) * PAGE_SIZE + index + 1}</td>
                          <td>{entry.entryNumber}</td>
                          <td>{formatDate(entry.entryDate)}</td>
                          <td>{entry.description}</td>
                          <td className="cell-muted">{sourceLabel(entry.sourceType)}</td>
                          <td className="cell-muted">{entry.createdBy?.fullName || '—'}</td>
                          <td>
                            <span className={`badge ${entry.status === 'REVERSED' ? 'badge-status-withdrawn' : 'badge-status-active'}`}>
                              {entry.status === 'REVERSED' ? 'Reversed' : 'Posted'}
                            </span>
                          </td>
                        </tr>
                        {expandedId === entry.id && (
                          <tr>
                            <td></td>
                            <td colSpan={6}>
                              <table className="chart-data-table">
                                <thead><tr><th>Account</th><th>Debit</th><th>Credit</th></tr></thead>
                                <tbody>
                                  {(entry.lines || []).map((line) => (
                                    <tr key={line.id}>
                                      <td>{line.account ? `${line.account.code} — ${line.account.name}` : '—'}</td>
                                      <td>{line.debitPesewas > 0 ? formatGHS(line.debitPesewas) : '—'}</td>
                                      <td>{line.creditPesewas > 0 ? formatGHS(line.creditPesewas) : '—'}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                    {entries.length === 0 && (
                      <tr><td colSpan={7} className="cell-muted">No journal entries match these filters.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="report-document-footer">
                <span>Generated {formatDateTime(new Date())}</span>
              </div>
            </div>
          </div>

          {pageCount > 1 && (
            <div className="row-actions" style={{ marginTop: '0.75rem' }}>
              <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
                Previous
              </button>
              <span className="cell-muted">Page {page} of {pageCount}</span>
              <button type="button" onClick={() => setPage((p) => Math.min(pageCount, p + 1))} disabled={page >= pageCount}>
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
