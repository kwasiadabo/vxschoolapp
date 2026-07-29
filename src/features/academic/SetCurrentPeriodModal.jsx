import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

// "End of term" or "new year" isn't an audit trail — require an actual
// explanation, mirroring financials/EditPaymentModal.jsx and the backend's
// validateSetCurrent.
const MIN_REASON_WORDS = 4;

function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

// `target` is { id, label, kind: 'academic year' | 'term', mutationFn }, or
// null when the modal is closed. `mutationFn` is setCurrentAcademicYear or
// setCurrentTerm from ./api, called as mutationFn(target.id, reason).
export function SetCurrentPeriodModal({ target, onClose, onDone }) {
  const toast = useToast();
  const [reason, setReason] = useState('');

  const mutation = useMutation({
    mutationFn: () => target.mutationFn(target.id, reason.trim()),
    onSuccess: () => {
      toast.success(`"${target.label}" is now the current ${target.kind}.`);
      setReason('');
      onDone();
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, `Failed to set the current ${target?.kind}.`));
    },
  });

  const handleClose = () => {
    setReason('');
    onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (countWords(reason) < MIN_REASON_WORDS) return;
    mutation.mutate();
  };

  return (
    <Modal open={!!target} onClose={handleClose} title={target ? `Set "${target.label}" as current ${target.kind}` : ''}>
      {target && (
        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="set-current-reason">Reason for change</label>
            <textarea
              id="set-current-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={mutation.isPending}
              rows={2}
              placeholder={`e.g. The ${target.kind} has ended and the school is ready to move on`}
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
              {mutation.isPending ? 'Saving…' : 'Confirm'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
