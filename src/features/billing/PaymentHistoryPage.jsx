import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchPaymentHistory } from './api';
import { PaymentReceiptModal } from './PaymentReceiptModal';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { ReceiptIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const PLAN_NAMES = {
  trial: 'Trial', tier_small: 'Starter', tier_medium: 'Growth', tier_large: 'Enterprise',
};

const PURPOSE_LABELS = { subscription: 'Subscription', training: 'Onboarding training' };
const STATUS_LABELS = { success: 'Paid', pending: 'Pending', failed: 'Failed' };

function planLabel(payment) {
  if (payment.purpose === 'training') {
    return payment.planCode === 'training_in_person' ? 'In-Person training' : 'Online training';
  }
  return PLAN_NAMES[payment.planCode] || payment.planCode;
}

// Every payment the school has made — subscription renewals and the
// one-time onboarding training fee alike — with a downloadable receipt for
// anything that actually succeeded. See billing/service.js#listPaymentHistory.
export function PaymentHistoryPage() {
  const [receiptPayment, setReceiptPayment] = useState(null);

  const { data: payments = [], isLoading } = useQuery({
    queryKey: ['billing', 'payment-history'],
    queryFn: fetchPaymentHistory,
  });

  return (
    <div>
      <div className="dashboard-hero">
        <div className="dashboard-hero-icon" aria-hidden="true">
          <ReceiptIcon />
        </div>
        <div className="dashboard-hero-body">
          <h2>Payment History</h2>
          <p className="dashboard-subhead">
            Every subscription and training payment made by your school, newest first — the plan or training type,
            amount, status, and payment reference for each one.
          </p>
        </div>
      </div>

      <PageCard>
        <PageCard.Body flush>
          {isLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Plan / Training</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Reference</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id}>
                      <td className="cell-muted">{formatDate(payment.paidAt || payment.createdAt)}</td>
                      <td>{PURPOSE_LABELS[payment.purpose] || payment.purpose}</td>
                      <td>{planLabel(payment)}</td>
                      <td>{formatGHS(payment.amountPesewas)}</td>
                      <td>{STATUS_LABELS[payment.status] || payment.status}</td>
                      <td className="cell-muted">{payment.reference}</td>
                      <td>
                        {payment.status === 'success' && (
                          <button type="button" onClick={() => setReceiptPayment(payment)}>
                            View receipt
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {payments.length === 0 && (
                    <tr>
                      <td colSpan={7} className="cell-muted">No payments yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <PaymentReceiptModal
        paymentId={receiptPayment?.id}
        reference={receiptPayment?.reference}
        onClose={() => setReceiptPayment(null)}
      />
    </div>
  );
}
