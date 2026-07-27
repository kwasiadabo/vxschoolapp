import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { voidBankTransaction } from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const MIN_REASON_WORDS = 3;
function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

// `transaction` is the ACTIVE bank deposit/withdrawal being voided, or null
// when closed. Voiding posts a reversing journal entry (ledgerPoster.js) —
// the transaction row is never deleted, only marked VOIDED.
export function VoidBankTransactionModal({ transaction, onClose, onVoided }) {
  const toast = useToast();
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (transaction) setReason('');
  }, [transaction]);

  const mutation = useMutation({
    mutationFn: (payload) => voidBankTransaction(transaction.id, payload),
    onSuccess: () => {
      toast.success('Transaction voided.');
      onVoided();
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to void transaction.')),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (countWords(reason) < MIN_REASON_WORDS) return;
    mutation.mutate({ reason: reason.trim() });
  };

  return (
    <Modal open={!!transaction} onClose={onClose} title={transaction ? `Void ${transaction.type === 'DEPOSIT' ? 'deposit' : 'withdrawal'}` : 'Void transaction'} wide>
      {transaction && (
        <>
          <p className="cell-muted">
            {formatDate(transaction.transactionDate)} · {formatGHS(transaction.amountPesewas)} · {transaction.cashAccount?.name}
            {transaction.counterparty ? ` · ${transaction.counterparty}` : ''}
          </p>
          <form className="modal-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="void-bank-transaction-reason">Reason for voiding</label>
              <textarea
                id="void-bank-transaction-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={mutation.isPending}
                rows={3}
                placeholder="e.g. Entered against the wrong bank account"
                required
              />
              <p className="form-field-hint">
                {countWords(reason) < MIN_REASON_WORDS
                  ? `Give a clear reason, more than 2 words (${countWords(reason)} so far).`
                  : `${countWords(reason)} words.`}
              </p>
            </div>
            <div className="modal-actions">
              <button type="submit" disabled={mutation.isPending || countWords(reason) < MIN_REASON_WORDS}>
                {mutation.isPending ? 'Voiding…' : 'Void transaction'}
              </button>
            </div>
          </form>
        </>
      )}
    </Modal>
  );
}
