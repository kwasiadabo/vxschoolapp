import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchBillPayments, deleteBillPayment } from './api';
import { PAYMENT_METHOD_LABELS } from './paymentMethods';
import { NewPaymentModal } from './NewPaymentModal';
import { EditPaymentModal } from './EditPaymentModal';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';
import { RevisionHistoryModal } from './RevisionHistoryModal';
import { DatePicker } from '../../components/DatePicker';
import { formatDate } from '../../lib/formatDate';
import { formatGHS } from '../../lib/formatCurrency';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { useAuth } from '../../store/AuthContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { EyeIcon, PencilIcon, HistoryIcon, TrashIcon, CardIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const today = () => new Date().toISOString().slice(0, 10);

function issuedByLabel(payment) {
  const person = payment.lastEditedBy || payment.recordedBy;
  return person?.fullName || person?.email || '—';
}

export function FeePaymentsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const { user, hasRole } = useAuth();
  const queryClient = useQueryClient();
  const canReverse = hasRole('SCHOOL_ADMIN', 'ACCOUNTANT');

  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [search, setSearch] = useState('');
  const [newPaymentOpen, setNewPaymentOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);
  const [previewPaymentId, setPreviewPaymentId] = useState(null);
  const [historyPaymentId, setHistoryPaymentId] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['bill-payments', from, to],
    queryFn: () => fetchBillPayments({ from, to }),
    enabled: !!from && !!to,
  });

  const payments = data?.payments;

  const filteredPayments = useMemo(() => {
    const list = payments || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((p) => {
      const name = p.Student?.fullName?.toLowerCase() || '';
      const studentNumber = p.Student?.studentNumber?.toLowerCase() || '';
      const receipt = p.receiptNumber?.toLowerCase() || '';
      const reference = p.reference?.toLowerCase() || '';
      return name.includes(q) || studentNumber.includes(q) || receipt.includes(q) || reference.includes(q);
    });
  }, [payments, search]);

  const refreshPayments = () => {
    queryClient.invalidateQueries({ queryKey: ['bill-payments'] });
    queryClient.invalidateQueries({ queryKey: ['bills'] });
  };

  const deleteMutation = useMutation({
    mutationFn: deleteBillPayment,
    onSuccess: () => {
      refreshPayments();
      toast.success('Payment reversed.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to reverse payment.')),
  });

  const handleDelete = async (payment) => {
    const ok = await confirm({
      title: 'Reverse this payment?',
      message: `This reverses the journal entry for ${payment.Student?.fullName}'s ${formatGHS(payment.amountPesewas)} `
        + `payment (receipt ${payment.receiptNumber}) and removes it. The bill balance will go back up. This cannot be undone.`,
      confirmLabel: 'Reverse payment',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(payment.id);
  };

  const handleToday = () => {
    setFrom(today());
    setTo(today());
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><CardIcon /></span>
        <div>
          <h2>Fee Payments</h2>
          <p className="page-subhead">
            Payments recorded for the selected period. A receipt is generated automatically and sent
            to the student&apos;s parents by SMS and email, with the full receipt attached to the email as a PDF.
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
          <div className="fee-payments-toolbar">
            <input
              type="text"
              className="fee-payments-search"
              placeholder="Search by name, admission no., receipt no., or reference"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="fee-payments-date-range">
              <label htmlFor="fee-payments-from">From</label>
              <DatePicker id="fee-payments-from" value={from} onChange={(e) => setFrom(e.target.value)} />
              <span className="fee-payments-date-sep">–</span>
              <label htmlFor="fee-payments-to">To</label>
              <DatePicker id="fee-payments-to" value={to} onChange={(e) => setTo(e.target.value)} />
              <button type="button" onClick={handleToday}>Today</button>
            </div>
          </div>
          <div className="page-header-actions">
            <button type="button" onClick={() => setNewPaymentOpen(true)}>New payment</button>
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
                  {filteredPayments.map((payment, index) => (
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
                            aria-label={`View ${payment.Student?.fullName}'s receipt`}
                            title="View receipt"
                          >
                            <EyeIcon />
                          </button>
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-edit"
                            onClick={() => setEditingPayment(payment)}
                            aria-label={`Edit ${payment.Student?.fullName}'s payment`}
                            title="Edit"
                          >
                            <PencilIcon />
                          </button>
                          {payment.revisionCount > 0 && (
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-view"
                              onClick={() => setHistoryPaymentId(payment.id)}
                              aria-label={`View revision history for ${payment.Student?.fullName}'s payment`}
                              title="History"
                            >
                              <HistoryIcon />
                            </button>
                          )}
                          {canReverse && (
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-void"
                              onClick={() => handleDelete(payment)}
                              disabled={deleteMutation.isPending || payment.recordedBy?.id === user?.id}
                              aria-label={`Reverse ${payment.Student?.fullName}'s payment`}
                              title={payment.recordedBy?.id === user?.id ? 'You recorded this payment — ask another authorized user to reverse it' : 'Reverse'}
                            >
                              <TrashIcon />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredPayments.length === 0 && (
                    <tr>
                      <td colSpan={8} className="cell-muted">
                        {(payments || []).length === 0 ? 'No payments recorded for this period.' : 'No payments match your search.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>

        {!isLoading && (
          <PageCard.Footer>
            <p className="cell-muted">
              {(payments || []).length} payment{(payments || []).length === 1 ? '' : 's'} · {formatGHS(data?.totalPesewas || 0)} collected
            </p>
          </PageCard.Footer>
        )}
      </PageCard>

      <NewPaymentModal
        open={newPaymentOpen}
        onClose={() => setNewPaymentOpen(false)}
        onRecorded={refreshPayments}
      />

      <EditPaymentModal
        payment={editingPayment}
        onClose={() => setEditingPayment(null)}
        onUpdated={refreshPayments}
      />

      {previewPaymentId && (
        <ReceiptPreviewModal
          paymentId={previewPaymentId}
          receiptNumber={(payments || []).find((p) => p.id === previewPaymentId)?.receiptNumber}
          onClose={() => setPreviewPaymentId(null)}
        />
      )}

      <RevisionHistoryModal paymentId={historyPaymentId} onClose={() => setHistoryPaymentId(null)} />
    </div>
  );
}
