import { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchLevy, fetchLevyCollection, fetchLevyPayments, closeLevy, reopenLevy, deleteLevyPayment,
} from './api';
import { NewLevyPaymentModal } from './NewLevyPaymentModal';
import { EditLevyPaymentModal } from './EditLevyPaymentModal';
import { LevyReceiptPreviewModal } from './LevyReceiptPreviewModal';
import { LevyRevisionHistoryModal } from './LevyRevisionHistoryModal';
import { LevyCollectionReportDocument } from './LevyCollectionReportDocument';
import { generateLevyCollectionReportPdf } from './levyReportPdf';
import { EyeIcon, PencilIcon, TrashIcon, HistoryIcon, LeviesIcon, ChevronIcon } from '../../app/AppLayout';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';
import { FREQUENCY_LABELS } from './frequencyLabels';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];
const STATUS_LABELS = { PAID: 'Paid', PARTIAL: 'Partial', UNPAID: 'Unpaid' };

function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

function issuedByLabel(payment) {
  const person = payment.lastEditedBy || payment.recordedBy;
  return person?.fullName || person?.email || '—';
}

export function LevyCollectionPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, hasRole } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const canReverse = hasRole('SCHOOL_ADMIN', 'ACCOUNTANT');

  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [exporting, setExporting] = useState(false);
  const [paymentRow, setPaymentRow] = useState(null);
  const [editingPayment, setEditingPayment] = useState(null);
  const [previewPaymentId, setPreviewPaymentId] = useState(null);
  const [historyPaymentId, setHistoryPaymentId] = useState(null);

  const { data: levy } = useQuery({ queryKey: ['levy', id], queryFn: () => fetchLevy(id) });

  const { data: collection, isLoading } = useQuery({
    queryKey: ['levy-collection', id],
    queryFn: () => fetchLevyCollection(id),
  });
  const rows = collection?.rows || EMPTY_ARRAY;
  const byClass = collection?.byClass || EMPTY_ARRAY;
  const summary = collection?.summary;

  const { data: paymentsData } = useQuery({
    queryKey: ['levy-payments', id],
    queryFn: () => fetchLevyPayments({ levyId: id }),
  });
  const payments = paymentsData?.payments || EMPTY_ARRAY;

  const filteredRows = useMemo(() => {
    let list = rows;
    if (classFilter !== 'all') list = list.filter((r) => r.classInfo?.classId === classFilter);
    if (statusFilter !== 'all') list = list.filter((r) => r.status === statusFilter);
    const query = search.trim().toLowerCase();
    if (query) {
      list = list.filter((r) => (
        r.student.fullName.toLowerCase().includes(query) || r.student.studentNumber.toLowerCase().includes(query)
      ));
    }
    return list;
  }, [rows, classFilter, statusFilter, search]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['levy', id] });
    queryClient.invalidateQueries({ queryKey: ['levy-collection', id] });
    queryClient.invalidateQueries({ queryKey: ['levy-payments', id] });
    queryClient.invalidateQueries({ queryKey: ['levies'] });
  };

  const closeMutation = useMutation({
    mutationFn: () => closeLevy(id),
    onSuccess: () => { invalidateAll(); toast.success('Levy closed to new payments.'); },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to close levy.')),
  });

  const reopenMutation = useMutation({
    mutationFn: () => reopenLevy(id),
    onSuccess: () => { invalidateAll(); toast.success('Levy reopened.'); },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to reopen levy.')),
  });

  const deletePaymentMutation = useMutation({
    mutationFn: deleteLevyPayment,
    onSuccess: () => { invalidateAll(); toast.success('Payment reversed.'); },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to reverse payment.')),
  });

  const handleDeletePayment = async (payment) => {
    const ok = await confirm({
      title: 'Reverse this payment?',
      message: `This reverses the journal entry for ${payment.Student?.fullName}'s ${formatGHS(payment.amountPesewas)} `
        + `payment (receipt ${payment.receiptNumber}) and removes it. The student's balance for this levy will go back up. This cannot be undone.`,
      confirmLabel: 'Reverse payment',
      tone: 'danger',
    });
    if (!ok) return;
    deletePaymentMutation.mutate(payment.id);
  };

  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateLevyCollectionReportPdf({
        levy, rows: filteredRows, summary, schoolName: user?.schoolName, logoDataUrl,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className="page-header-row">
        <button type="button" className="link-button" onClick={() => navigate('/admin/levies')}>← All levies</button>
      </div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><LeviesIcon /></span>
        <div>
          <h2>{levy?.name || 'Levy'}</h2>
          {levy?.description && <p className="page-subhead">{levy.description}</p>}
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
      {levy && levy.frequency !== 'ONE_TIME' && (
        <p className="cell-muted">
          {FREQUENCY_LABELS[levy.frequency]} · starts {levy.startDate ? formatDate(levy.startDate) : '—'}
        </p>
      )}

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          <div className="report-summary-grid">
            <div className="report-stat">
              <span className="report-stat-label">Expected</span>
              <span className="report-stat-value">{formatGHS(summary?.totalExpectedPesewas)}</span>
            </div>
            <div className="report-stat">
              <span className="report-stat-label">Collected</span>
              <span className="report-stat-value">{formatGHS(summary?.totalCollectedPesewas)}</span>
            </div>
            <div className="report-stat">
              <span className="report-stat-label">Outstanding</span>
              <span className="report-stat-value">{formatGHS(summary?.totalOutstandingPesewas)}</span>
            </div>
            <div className="report-stat">
              <span className="report-stat-label">Collection rate</span>
              <span className="report-stat-value">{summary?.collectionRatePercent ?? 0}%</span>
            </div>
          </div>

          <PageCard>
            <PageCard.Header>
              <div className="fee-amount-scope-row">
                <div className="form-field">
                  <label htmlFor="levy-collection-search">Search</label>
                  <input
                    id="levy-collection-search"
                    className="filter-search"
                    placeholder="Search by name or student #"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="levy-collection-class">Class</label>
                  <select id="levy-collection-class" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
                    <option value="all">All classes</option>
                    {byClass.map((c) => (
                      <option key={c.classId} value={c.classId}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="levy-collection-status">Status</label>
                  <select id="levy-collection-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="all">All statuses</option>
                    <option value="PAID">Paid</option>
                    <option value="PARTIAL">Partial</option>
                    <option value="UNPAID">Unpaid</option>
                  </select>
                </div>
              </div>

              <div className="report-preview-toolbar">
                <p className="cell-muted">{filteredRows.length} student{filteredRows.length === 1 ? '' : 's'}</p>
                <div className="row-actions">
                  {levy && levy.frequency !== 'ONE_TIME' && (
                    <>
                      <button type="button" onClick={() => navigate(`/admin/levies/${id}/take-fees`)}>Take fees</button>
                      <button type="button" onClick={() => navigate(`/admin/levies/${id}/period-report`)}>Period report</button>
                    </>
                  )}
                  {levy && (levy.status === 'ACTIVE' ? (
                    <button type="button" onClick={() => closeMutation.mutate()} disabled={closeMutation.isPending}>Close levy</button>
                  ) : (
                    <button type="button" onClick={() => reopenMutation.mutate()} disabled={reopenMutation.isPending}>Reopen levy</button>
                  ))}
                  <button type="button" onClick={printReport}>Print</button>
                  <button type="button" onClick={handleDownload} disabled={exporting}>
                    {exporting ? 'Preparing PDF…' : 'Download PDF'}
                  </button>
                </div>
              </div>
            </PageCard.Header>

            <PageCard.Body flush>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Student</th>
                      <th>Class</th>
                      <th className="cell-amount">Owed</th>
                      <th className="cell-amount">Paid</th>
                      <th className="cell-amount">Balance</th>
                      <th>Status</th>
                      <th>Last payment</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.map((row, index) => (
                      <tr key={row.student.id}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>
                          {row.student.fullName}{' '}
                          <span className="cell-muted">({row.student.studentNumber})</span>
                        </td>
                        <td>{row.classInfo ? [row.classInfo.levelName, row.classInfo.className].filter(Boolean).join(' — ') : '—'}</td>
                        <td className="cell-amount">{formatGHS(row.owedPesewas)}</td>
                        <td className="cell-amount">{formatGHS(row.paidPesewas)}</td>
                        <td className="cell-amount">{formatGHS(Math.max(0, row.balancePesewas))}</td>
                        <td>
                          <span className={`badge ${row.status === 'PAID' ? 'badge-status-active' : row.status === 'PARTIAL' ? 'badge-status-open' : 'badge-status-withdrawn'}`}>
                            {STATUS_LABELS[row.status]}
                          </span>
                        </td>
                        <td className="cell-muted">{row.lastPaymentDate ? formatDate(row.lastPaymentDate) : '—'}</td>
                        <td>
                          <button
                            type="button"
                            onClick={() => setPaymentRow(row)}
                            disabled={levy?.status !== 'ACTIVE'}
                          >
                            Record payment
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filteredRows.length === 0 && (
                      <tr>
                        <td colSpan={9} className="cell-muted">No students match this filter.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </PageCard.Body>
          </PageCard>

          <PageCard>
            <PageCard.Header>
              <div className="page-header-row">
                <h3>Payments</h3>
              </div>
            </PageCard.Header>
            <PageCard.Body flush>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Date</th>
                      <th>Student</th>
                      <th>Amount</th>
                      <th>Method</th>
                      <th>Receipt</th>
                      <th>Issued by</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((payment, index) => (
                      <tr key={payment.id}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>{formatDate(payment.paidDate)}</td>
                        <td>
                          {payment.Student?.fullName}{' '}
                          <span className="cell-muted">({payment.Student?.studentNumber})</span>
                        </td>
                        <td>{formatGHS(payment.amountPesewas)}</td>
                        <td>{PAYMENT_METHOD_LABELS[payment.method] || payment.method}</td>
                        <td>
                          {payment.receiptNumber}
                          {payment.revisionCount > 0 && <span className="badge badge-edited">Edited</span>}
                        </td>
                        <td>{issuedByLabel(payment)}</td>
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-view"
                              onClick={() => setPreviewPaymentId(payment.id)}
                              aria-label={`View receipt for ${payment.Student?.fullName}`}
                              title="View receipt"
                            >
                              <EyeIcon />
                            </button>
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-edit"
                              onClick={() => setEditingPayment(payment)}
                              aria-label={`Edit payment for ${payment.Student?.fullName}`}
                              title="Edit"
                            >
                              <PencilIcon />
                            </button>
                            {payment.revisionCount > 0 && (
                              <button
                                type="button"
                                className="row-icon-btn row-icon-btn-view"
                                onClick={() => setHistoryPaymentId(payment.id)}
                                aria-label={`View revision history for ${payment.Student?.fullName}`}
                                title="History"
                              >
                                <HistoryIcon />
                              </button>
                            )}
                            {canReverse && (
                              <button
                                type="button"
                                className="row-icon-btn row-icon-btn-delete"
                                onClick={() => handleDeletePayment(payment)}
                                disabled={deletePaymentMutation.isPending || payment.recordedBy?.id === user?.id}
                                aria-label={`Reverse payment for ${payment.Student?.fullName}`}
                                title={payment.recordedBy?.id === user?.id ? 'You recorded this payment — ask another authorized user to reverse it' : 'Reverse'}
                              >
                                <TrashIcon />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {payments.length === 0 && (
                      <tr>
                        <td colSpan={8} className="cell-muted">No payments recorded yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </PageCard.Body>
          </PageCard>

          <div className="report-print-area">
            <LevyCollectionReportDocument
              levy={levy}
              rows={filteredRows}
              summary={summary}
              schoolName={user?.schoolName}
              logoSrc={logoUrl}
            />
          </div>
        </>
      )}

      <NewLevyPaymentModal
        levy={levy}
        row={paymentRow}
        onClose={() => setPaymentRow(null)}
        onRecorded={invalidateAll}
      />

      <EditLevyPaymentModal
        payment={editingPayment}
        onClose={() => setEditingPayment(null)}
        onUpdated={invalidateAll}
      />

      {previewPaymentId && (
        <LevyReceiptPreviewModal
          paymentId={previewPaymentId}
          receiptNumber={payments.find((p) => p.id === previewPaymentId)?.receiptNumber}
          onClose={() => setPreviewPaymentId(null)}
        />
      )}

      <LevyRevisionHistoryModal paymentId={historyPaymentId} onClose={() => setHistoryPaymentId(null)} />
    </div>
  );
}
