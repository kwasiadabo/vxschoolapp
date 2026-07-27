import { useMutation } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { approveInventoryRequest } from './api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

// `request` is the PENDING row being approved, or null when closed.
// Approving only authorizes the request — stock doesn't leave the store
// until it's separately issued (see IssueInventoryModal.jsx).
export function ApproveInventoryModal({ request, onClose, onApproved }) {
  const toast = useToast();

  const mutation = useMutation({
    mutationFn: () => approveInventoryRequest(request.id),
    onSuccess: () => {
      toast.success('Request approved — issue it from the store when ready.');
      onApproved();
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to approve request.')),
  });

  return (
    <Modal open={!!request} onClose={onClose} title={request ? `Approve — ${request.InventoryItem?.name}` : 'Approve'}>
      {request && (
        <>
          <p className="cell-muted">
            {request.quantity} {request.InventoryItem?.unit} · {request.purpose} · Requested by{' '}
            {request.requestedBy?.fullName || request.requestedBy?.email}
          </p>
          <p>Approving authorizes this request. You&apos;ll issue the stock separately once it&apos;s handed over.</p>
          <div className="modal-actions">
            <button type="button" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
              {mutation.isPending ? 'Approving…' : 'Approve'}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
