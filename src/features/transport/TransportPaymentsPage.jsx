import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchTransportPayments, deleteTransportPayment } from './api';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';
import { NewTransportPaymentModal } from './NewTransportPaymentModal';
import { EditTransportPaymentModal } from './EditTransportPaymentModal';
import { TransportReceiptPreviewModal } from './TransportReceiptPreviewModal';
import { TransportRevisionHistoryModal } from './TransportRevisionHistoryModal';
import { formatDate } from '../../lib/formatDate';
import { formatGHS } from '../../lib/formatCurrency';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { useAuth } from '../../store/AuthContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { EyeIcon, PencilIcon, HistoryIcon, CloseIcon, CardIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

function issuedByLabel(payment) {
  const person = payment.lastEditedBy || payment.recordedBy;
  return person?.fullName || person?.email || '—';
}

export function TransportPaymentsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const { user, hasRole } = useAuth();
  const queryClient = useQueryClient();
  const canReverse = hasRole('SCHOOL_ADMIN', 'ACCOUNTANT');

  const [search, setSearch] = useState('');
  const [newPaymentOpen, setNewPaymentOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);
  const [previewPaymentId, setPreviewPaymentId] = useState(null);
  const [historyPaymentId, setHistoryPaymentId] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['transport-payments'],
    queryFn: () => fetchTransportPayments(),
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
    queryClient.invalidateQueries({ queryKey: ['transport-payments'] });
    queryClient.invalidateQueries({ queryKey: ['transport-billing-report'] });
  };

  const deleteMutation = useMutation({
    mutationFn: deleteTransportPayment,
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
        + `payment (receipt ${payment.receiptNumber}) and removes it. The invoice balance will go back up. This cannot be undone.`,
      confirmLabel: 'Reverse payment',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(payment.id);
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><CardIcon /></span>
        <div>
          <h2>Transport Payments</h2>
          <p className="page-subhead">
            Payments recorded against transport invoices. A receipt is generated automatically and sent to the
            student&apos;s parents by SMS and email. A first payment that fully settles a new subscription&apos;s invoice
            confirms it and adds the student to the roster — see Transport → Billing to generate invoices and track
            outstanding balances. A partial payment leaves the subscription awaiting payment until the rest is
            settled.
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
          <input
            type="text"
            className="filter-search"
            placeholder="Search by name, student number, receipt no., or reference"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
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
                    <th>Vehicle</th>
                    <th>Period</th>
                    <th className="cell-amount">Amount</th>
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
                      <td className="cell-muted">{payment.TransportInvoice?.Vehicle?.name || '—'}</td>
                      <td className="cell-muted">{payment.TransportInvoice?.periodLabel || '—'}</td>
                      <td className="cell-amount">{formatGHS(payment.amountPesewas)}</td>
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
                            aria-label={`Edit ${payment.Student?.fullName}'s payment`}
                            title="Edit"
                          >
                            <PencilIcon />
                          </button>
                          {payment.revisionCount > 0 && (
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-print"
                              onClick={() => setHistoryPaymentId(payment.id)}
                              aria-label={`View history for ${payment.Student?.fullName}'s payment`}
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
                              <CloseIcon />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredPayments.length === 0 && (
                    <tr>
                      <td colSpan={10} className="cell-muted">
                        {(payments || []).length === 0 ? 'No transport payments recorded yet.' : 'No payments match your search.'}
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

      <NewTransportPaymentModal
        open={newPaymentOpen}
        onClose={() => setNewPaymentOpen(false)}
        onRecorded={refreshPayments}
      />

      <EditTransportPaymentModal
        payment={editingPayment}
        onClose={() => setEditingPayment(null)}
        onUpdated={refreshPayments}
      />

      {previewPaymentId && (
        <TransportReceiptPreviewModal
          paymentId={previewPaymentId}
          receiptNumber={(payments || []).find((p) => p.id === previewPaymentId)?.receiptNumber}
          onClose={() => setPreviewPaymentId(null)}
        />
      )}

      <TransportRevisionHistoryModal paymentId={historyPaymentId} onClose={() => setHistoryPaymentId(null)} />
    </div>
  );
}
