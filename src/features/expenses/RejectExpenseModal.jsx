import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { rejectExpenseRequest } from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const MIN_REASON_WORDS = 4;
function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

// `request` is the PENDING row being rejected, or null when closed.
export function RejectExpenseModal({ request, onClose, onRejected }) {
  const toast = useToast();
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (request) setReason('');
  }, [request]);

  const mutation = useMutation({
    mutationFn: (payload) => rejectExpenseRequest(request.id, payload),
    onSuccess: () => {
      toast.success('Request rejected.');
      onRejected();
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to reject request.')),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (countWords(reason) < MIN_REASON_WORDS) return;
    mutation.mutate({ rejectionReason: reason.trim() });
  };

  return (
    <Modal open={!!request} onClose={onClose} title={request ? `Reject — ${request.ExpenseItem?.name}` : 'Reject'} wide>
      {request && (
        <>
          <p className="cell-muted">
            {request.description} · {formatGHS(request.amountPesewas)} · Requested by{' '}
            {request.requestedBy?.fullName || request.requestedBy?.email}
          </p>
          <form className="modal-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="reject-expense-reason">Reason for rejecting</label>
              <textarea
                id="reject-expense-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={mutation.isPending}
                rows={3}
                placeholder="e.g. Not budgeted this term — resubmit with a quote next term"
                required
              />
              <p className="form-field-hint">
                {countWords(reason) < MIN_REASON_WORDS
                  ? `Give a clear reason, more than 3 words (${countWords(reason)} so far).`
                  : `${countWords(reason)} words.`}
              </p>
            </div>
            <div className="modal-actions">
              <button type="submit" disabled={mutation.isPending || countWords(reason) < MIN_REASON_WORDS}>
                {mutation.isPending ? 'Rejecting…' : 'Reject request'}
              </button>
            </div>
          </form>
        </>
      )}
    </Modal>
  );
}
