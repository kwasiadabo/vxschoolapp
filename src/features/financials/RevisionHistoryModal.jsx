import { useQuery } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { fetchBillPaymentRevisions } from './api';
import { PAYMENT_METHOD_LABELS } from './paymentMethods';
import { formatDate } from '../../lib/formatDate';
import { formatGHS } from '../../lib/formatCurrency';

function describeValues(values) {
  return `${formatGHS(values.amountPesewas)} · ${PAYMENT_METHOD_LABELS[values.method] || values.method} · ${formatDate(values.paidDate)}`;
}

export function RevisionHistoryModal({ paymentId, onClose }) {
  const { data: revisions = [], isLoading } = useQuery({
    queryKey: ['bill-payment-revisions', paymentId],
    queryFn: () => fetchBillPaymentRevisions(paymentId),
    enabled: !!paymentId,
  });

  return (
    <Modal open={!!paymentId} onClose={onClose} title="Edit history" wide>
      {isLoading ? (
        <p className="cell-muted">Loading history…</p>
      ) : revisions.length === 0 ? (
        <p className="cell-muted">No edits recorded for this payment.</p>
      ) : (
        <div className="ledger-list">
          {revisions.map((revision) => (
            <div key={revision.id} className="revision-entry">
              <div className="ledger-row">
                <span>{revision.changedByName || '—'}</span>
                <span className="cell-muted">{formatDate(revision.changedAt)}</span>
              </div>
              <p className="revision-reason">&quot;{revision.reason}&quot;</p>
              <div className="ledger-row">
                <span className="cell-muted">Before</span>
                <span>{describeValues(revision.previousValues)}</span>
              </div>
              <div className="ledger-row">
                <span className="cell-muted">After</span>
                <span>{describeValues(revision.newValues)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
