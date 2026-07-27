import { useMutation } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { issueInventoryRequest } from './api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

// `request` is the APPROVED, not-yet-issued row being handed over, or null
// when closed. This is the point stock actually leaves the store — the
// backend rejects it if there isn't enough left.
export function IssueInventoryModal({ request, onClose, onIssued }) {
  const toast = useToast();

  const mutation = useMutation({
    mutationFn: () => issueInventoryRequest(request.id),
    onSuccess: () => {
      toast.success('Stock issued.');
      onIssued();
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to issue stock.')),
  });

  return (
    <Modal open={!!request} onClose={onClose} title={request ? `Issue — ${request.InventoryItem?.name}` : 'Issue'}>
      {request && (
        <>
          <p className="cell-muted">
            {request.quantity} {request.InventoryItem?.unit} · {request.purpose} · Requested by{' '}
            {request.requestedBy?.fullName || request.requestedBy?.email}
          </p>
          <p>Confirm the stock has been handed over. This reduces the item&apos;s stock on hand.</p>
          <div className="modal-actions">
            <button type="button" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
              {mutation.isPending ? 'Issuing…' : 'Confirm issue'}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
