import { useMutation } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { approveExpenseRequest } from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

// `request` is the PENDING row being approved, or null when closed.
// Approval only recognizes the liability (Dr Expense / Cr Accounts
// Payable) — it no longer captures how/when it was paid; that's a
// separate later step (see MarkExpensePaidModal.jsx) once the school
// actually hands over the cash.
export function ApproveExpenseModal({ request, onClose, onApproved }) {
  const toast = useToast();

  const mutation = useMutation({
    mutationFn: () => approveExpenseRequest(request.id),
    onSuccess: () => {
      toast.success('Expense approved — outstanding until marked paid.');
      onApproved();
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to approve request.')),
  });

  return (
    <Modal open={!!request} onClose={onClose} title={request ? `Approve — ${request.ExpenseItem?.name}` : 'Approve'}>
      {request && (
        <>
          <p className="cell-muted">
            {request.description} · {formatGHS(request.amountPesewas)} · Requested by{' '}
            {request.requestedBy?.fullName || request.requestedBy?.email}
          </p>
          <p>
            Approving records this as an outstanding liability (Accounts Payable). You&apos;ll mark it paid
            separately once the cash actually goes out.
          </p>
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
