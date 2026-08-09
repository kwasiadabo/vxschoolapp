import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchLevy, fetchLevyCollection, bulkRecordLevyPayments } from './api';
import { CashAccountSelect } from '../accounting/CashAccountSelect';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';
import { formatGHS } from '../../lib/formatCurrency';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { DatePicker } from '../../components/DatePicker';
import { ChevronIcon, WalletIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];
const STATUS_LABELS = { PAID: 'Paid', PARTIAL: 'Partial', UNPAID: 'Unpaid' };

const emptyBatch = {
  paidDate: new Date().toISOString().slice(0, 10),
  method: 'CASH',
  cashAccountId: '',
};

// Bulk, queue-style collection — the canteen "take fees" workflow. Defaulting
// students (balance owing) are pre-checked on load so a cashier can just
// review + submit rather than hand-picking everyone; the class/search
// filters only narrow what's *visible*, selection itself is independent of
// the current filter (same convention as LevyCollectionPage's filteredRows).
export function TakeLevyFeesPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [batch, setBatch] = useState(emptyBatch);
  const [selectedIds, setSelectedIds] = useState([]);
  const [amountOverrides, setAmountOverrides] = useState({});
  const [classFilter, setClassFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [lastResult, setLastResult] = useState(null);
  const initializedRef = useRef(false);

  const { data: levy } = useQuery({ queryKey: ['levy', id], queryFn: () => fetchLevy(id) });

  const { data: collection, isLoading } = useQuery({
    queryKey: ['levy-collection', id],
    queryFn: () => fetchLevyCollection(id),
  });
  const rows = collection?.rows || EMPTY_ARRAY;
  const byClass = collection?.byClass || EMPTY_ARRAY;

  // Pre-check every currently-defaulting student the first time the
  // collection sheet loads — a cashier taking fees usually wants "everyone
  // who still owes," not to hand-pick from scratch.
  useEffect(() => {
    if (initializedRef.current || !collection) return;
    setSelectedIds(rows.filter((r) => r.balancePesewas > 0).map((r) => r.student.id));
    initializedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection]);

  const filteredRows = useMemo(() => {
    let list = rows;
    if (classFilter !== 'all') list = list.filter((r) => r.classInfo?.classId === classFilter);
    const query = search.trim().toLowerCase();
    if (query) {
      list = list.filter((r) => (
        r.student.fullName.toLowerCase().includes(query) || r.student.studentNumber.toLowerCase().includes(query)
      ));
    }
    return list;
  }, [rows, classFilter, search]);

  const selectedSet = new Set(selectedIds);
  const toggleSelected = (studentId) => {
    setSelectedIds((prev) => (
      prev.includes(studentId) ? prev.filter((v) => v !== studentId) : [...prev, studentId]
    ));
  };
  const allVisibleSelected = filteredRows.length > 0 && filteredRows.every((r) => selectedSet.has(r.student.id));
  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const visibleIds = new Set(filteredRows.map((r) => r.student.id));
      setSelectedIds((prev) => prev.filter((v) => !visibleIds.has(v)));
    } else {
      setSelectedIds((prev) => [...new Set([...prev, ...filteredRows.map((r) => r.student.id)])]);
    }
  };

  const setAmountOverride = (studentId, value) => {
    setAmountOverrides((prev) => ({ ...prev, [studentId]: value }));
  };

  const bulkMutation = useMutation({
    mutationFn: () => {
      const records = selectedIds.map((studentId) => {
        const override = amountOverrides[studentId];
        const record = { studentId };
        if (override) record.amountPesewas = Math.round(Number(override) * 100);
        return record;
      });
      return bulkRecordLevyPayments(id, {
        paidDate: batch.paidDate,
        method: batch.method,
        cashAccountId: batch.cashAccountId,
        records,
      });
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['levy', id] });
      queryClient.invalidateQueries({ queryKey: ['levy-collection', id] });
      queryClient.invalidateQueries({ queryKey: ['levy-payments', id] });
      queryClient.invalidateQueries({ queryKey: ['levies'] });
      setLastResult(result);
      const failureNote = result.notificationFailures
        ? ` (${result.notificationFailures} receipt notification${result.notificationFailures === 1 ? '' : 's'} failed to send.)`
        : '';
      toast.success(`Recorded ${result.count} payment${result.count === 1 ? '' : 's'}.${failureNote}`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to record payments.')),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    bulkMutation.mutate();
  };

  const startOver = () => {
    setLastResult(null);
    setSelectedIds(rows.filter((r) => r.balancePesewas > 0).map((r) => r.student.id));
    setAmountOverrides({});
  };

  const isClosed = levy && levy.status !== 'ACTIVE';

  return (
    <div>
      <div className="page-header-row">
        <button type="button" className="link-button" onClick={() => navigate(`/admin/levies/${id}`)}>← Back to levy</button>
      </div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><WalletIcon /></span>
        <div className="page-header-text">
          <h2>Take fees — {levy?.name || 'Levy'}</h2>
          <p className="page-subhead">
            Record the same-period payment for several students at once — students currently owing are pre-selected.
            Untick anyone who isn&apos;t paying this time before submitting; the rest are recorded as fully paid for
            the period.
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

      {isClosed && (
        <p className="cell-negative">This levy is closed to new payments.</p>
      )}

      {isLoading ? (
        <p>Loading…</p>
      ) : lastResult ? (
        <PageCard>
          <PageCard.Header>
            <h4>Payments recorded</h4>
          </PageCard.Header>
          <PageCard.Body>
            <div className="ledger-list">
              <div className="ledger-row">
                <span className="cell-muted">Students charged</span>
                <strong>{lastResult.count}</strong>
              </div>
              {lastResult.notificationFailures > 0 && (
                <div className="ledger-row">
                  <span className="cell-muted">Receipt notifications failed</span>
                  <strong>{lastResult.notificationFailures}</strong>
                </div>
              )}
            </div>
          </PageCard.Body>
          <PageCard.Footer>
            <div className="modal-actions">
              <button type="button" onClick={startOver}>Take more fees</button>
              <button type="button" onClick={() => navigate(`/admin/levies/${id}`)}>Back to levy</button>
            </div>
          </PageCard.Footer>
        </PageCard>
      ) : (
        <form className="page-card" onSubmit={handleSubmit}>
          <PageCard.Header>
            <div className="fee-amount-scope-row">
              <div className="form-field">
                <label htmlFor="take-fees-date">Date of payment</label>
                <DatePicker
                  id="take-fees-date"
                  value={batch.paidDate}
                  onChange={(e) => setBatch({ ...batch, paidDate: e.target.value })}
                  disabled={isClosed || bulkMutation.isPending}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="take-fees-method">Mode of payment</label>
                <select
                  id="take-fees-method"
                  value={batch.method}
                  onChange={(e) => setBatch({ ...batch, method: e.target.value })}
                  disabled={isClosed || bulkMutation.isPending}
                >
                  {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="take-fees-cash-account">Cash/bank account</label>
                <CashAccountSelect
                  id="take-fees-cash-account"
                  value={batch.cashAccountId}
                  onChange={(cashAccountId) => setBatch({ ...batch, cashAccountId })}
                  disabled={isClosed || bulkMutation.isPending}
                />
              </div>
            </div>

            <div className="fee-amount-scope-row">
              <div className="form-field">
                <label htmlFor="take-fees-search">Search</label>
                <input
                  id="take-fees-search"
                  className="filter-search"
                  placeholder="Search by name or student #"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="take-fees-class">Class</label>
                <select id="take-fees-class" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
                  <option value="all">All classes</option>
                  {byClass.map((c) => (
                    <option key={c.classId} value={c.classId}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </PageCard.Header>

          <PageCard.Body flush>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAllVisible}
                        aria-label="Select all visible students"
                        disabled={isClosed}
                      />
                    </th>
                    <th>#</th>
                    <th>Student</th>
                    <th>Class</th>
                    <th className="cell-amount">Balance</th>
                    <th>Status</th>
                    <th>Amount to charge</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row, index) => {
                    const checked = selectedSet.has(row.student.id);
                    return (
                      <tr key={row.student.id}>
                        <td>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelected(row.student.id)}
                            aria-label={`Select ${row.student.fullName}`}
                            disabled={isClosed}
                          />
                        </td>
                        <td className="cell-muted">{index + 1}</td>
                        <td>
                          {row.student.fullName}{' '}
                          <span className="cell-muted">({row.student.studentNumber})</span>
                        </td>
                        <td>{row.classInfo ? [row.classInfo.levelName, row.classInfo.className].filter(Boolean).join(' — ') : '—'}</td>
                        <td className="cell-amount">{formatGHS(Math.max(0, row.balancePesewas))}</td>
                        <td>
                          <span className={`badge ${row.status === 'PAID' ? 'badge-status-active' : row.status === 'PARTIAL' ? 'badge-status-open' : 'badge-status-withdrawn'}`}>
                            {STATUS_LABELS[row.status]}
                          </span>
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            className="fee-grid-input"
                            placeholder="Levy rate"
                            value={amountOverrides[row.student.id] || ''}
                            onChange={(e) => setAmountOverride(row.student.id, e.target.value)}
                            disabled={isClosed || !checked}
                          />
                        </td>
                      </tr>
                    );
                  })}
                  {filteredRows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="cell-muted">No students match this filter.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </PageCard.Body>

          <PageCard.Footer>
            <div className="modal-actions">
              <button
                type="submit"
                disabled={
                  isClosed
                  || bulkMutation.isPending
                  || selectedIds.length === 0
                  || !batch.paidDate
                  || !batch.method
                  || !batch.cashAccountId
                }
              >
                {bulkMutation.isPending
                  ? 'Recording…'
                  : `Take fees from ${selectedIds.length} student${selectedIds.length === 1 ? '' : 's'}`}
              </button>
            </div>
          </PageCard.Footer>
        </form>
      )}
    </div>
  );
}
