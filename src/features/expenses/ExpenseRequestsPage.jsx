import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchExpenseRequests, fetchExpenseItems, deleteExpenseRequest,
} from './api';
import { ExpenseRequestFormModal } from './ExpenseRequestFormModal';
import { ApproveExpenseModal } from './ApproveExpenseModal';
import { MarkExpensePaidModal } from './MarkExpensePaidModal';
import { RejectExpenseModal } from './RejectExpenseModal';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';

const EMPTY_ARRAY = [];
const STATUS_LABELS = { PENDING: 'Pending', APPROVED: 'Approved', REJECTED: 'Rejected' };
const STATUS_BADGE_CLASS = {
  PENDING: 'badge-status-open', APPROVED: 'badge-status-active', REJECTED: 'badge-status-withdrawn',
};

export function ExpenseRequestsPage() {
  const { user, hasRole } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const canRequest = hasRole('SCHOOL_ADMIN', 'ACCOUNTANT', 'ADMINISTRATOR');
  const canApprove = hasRole('SCHOOL_ADMIN', 'HEAD_TEACHER');
  const isSchoolAdmin = hasRole('SCHOOL_ADMIN');

  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState(null);
  const [approvingRequest, setApprovingRequest] = useState(null);
  const [payingRequest, setPayingRequest] = useState(null);
  const [rejectingRequest, setRejectingRequest] = useState(null);

  const { data: requests = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['expense-requests'],
    queryFn: () => fetchExpenseRequests(),
  });
  const { data: expenseItems = EMPTY_ARRAY } = useQuery({
    queryKey: ['expense-items'],
    queryFn: fetchExpenseItems,
  });

  const filteredRequests = useMemo(() => {
    let list = requests;
    if (statusFilter !== 'all') list = list.filter((r) => r.status === statusFilter);
    const query = search.trim().toLowerCase();
    if (query) {
      list = list.filter((r) => (
        r.description.toLowerCase().includes(query) || r.ExpenseItem?.name.toLowerCase().includes(query)
      ));
    }
    return list;
  }, [requests, statusFilter, search]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['expense-requests'] });

  const deleteMutation = useMutation({
    mutationFn: deleteExpenseRequest,
    onSuccess: () => {
      invalidate();
      toast.success('Request removed.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to remove request.')),
  });

  const handleNewRequest = () => {
    setEditingRequest(null);
    setFormOpen(true);
  };

  const handleEdit = (request) => {
    setEditingRequest(request);
    setFormOpen(true);
  };

  const handleDelete = async (request) => {
    const isVoid = request.status === 'APPROVED';
    const ok = await confirm({
      title: isVoid ? 'Void this approved expense?' : 'Cancel this request?',
      message: isVoid
        ? `This permanently removes the recorded expense for "${request.description}". This cannot be undone.`
        : `Cancel the request for "${request.description}"?`,
      confirmLabel: isVoid ? 'Void expense' : 'Cancel request',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(request.id);
  };

  const isSaving = deleteMutation.isPending;

  return (
    <div>
      <div className="page-header-row">
        <h2>Expense Requests</h2>
        {canRequest && <button type="button" onClick={handleNewRequest}>New request</button>}
      </div>
      <p className="dashboard-subhead">
        Every expense request, from submission through approval or rejection. A request only becomes a recorded
        expense once a school admin or head teacher approves it — nobody can approve their own request.
      </p>

      <div className="fee-amount-scope-row">
        <div className="form-field">
          <label htmlFor="expense-requests-search">Search</label>
          <input
            id="expense-requests-search"
            className="filter-search"
            placeholder="Search by item or description"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="form-field">
          <label htmlFor="expense-requests-status">Status</label>
          <select id="expense-requests-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Date</th>
                <th>Item</th>
                <th>Description</th>
                <th className="cell-amount">Amount</th>
                <th>Requested by</th>
                <th>Status</th>
                <th>Details</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filteredRequests.map((request, index) => {
                const isOwn = request.requestedBy?.id === user?.id;
                const canActOnThis = request.requestedBy?.id !== user?.id;
                return (
                  <tr key={request.id}>
                    <td className="cell-muted">{index + 1}</td>
                    <td>{formatDate(request.expenseDate)}</td>
                    <td>{request.ExpenseItem?.name || '—'}</td>
                    <td>{request.description}</td>
                    <td className="cell-amount">{formatGHS(request.amountPesewas)}</td>
                    <td className="cell-muted">{request.requestedBy?.fullName || request.requestedBy?.email}</td>
                    <td>
                      <span className={`badge ${STATUS_BADGE_CLASS[request.status]}`}>
                        {STATUS_LABELS[request.status]}
                      </span>
                    </td>
                    <td className="cell-muted">
                      {request.status === 'APPROVED' && request.paymentStatus === 'PAID' && (
                        <>
                          {PAYMENT_METHOD_LABELS[request.paymentMethod] || request.paymentMethod}
                          {request.paymentReference ? ` · ${request.paymentReference}` : ''}
                          {' · '}{formatDate(request.paidDate)}
                        </>
                      )}
                      {request.status === 'APPROVED' && request.paymentStatus === 'UNPAID' && 'Awaiting payment'}
                      {request.status === 'REJECTED' && `"${request.rejectionReason}"`}
                    </td>
                    <td>
                      <div className="row-actions">
                        {request.status === 'PENDING' && (isOwn || isSchoolAdmin) && (
                          <>
                            <button type="button" onClick={() => handleEdit(request)}>Edit</button>
                            <button type="button" onClick={() => handleDelete(request)} disabled={isSaving}>Cancel</button>
                          </>
                        )}
                        {request.status === 'PENDING' && canApprove && canActOnThis && (
                          <>
                            <button type="button" onClick={() => setApprovingRequest(request)}>Approve</button>
                            <button type="button" onClick={() => setRejectingRequest(request)}>Reject</button>
                          </>
                        )}
                        {request.status === 'PENDING' && canApprove && !canActOnThis && (
                          <span className="cell-muted">Awaiting another approver</span>
                        )}
                        {request.status === 'APPROVED' && request.paymentStatus === 'UNPAID' && canApprove && (
                          <button type="button" onClick={() => setPayingRequest(request)}>Mark paid</button>
                        )}
                        {request.status === 'APPROVED' && isSchoolAdmin && (
                          <button type="button" onClick={() => handleDelete(request)} disabled={isSaving}>Void</button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredRequests.length === 0 && (
                <tr>
                  <td colSpan={9} className="cell-muted">No expense requests match this filter.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <ExpenseRequestFormModal
        open={formOpen}
        request={editingRequest}
        expenseItems={expenseItems}
        onClose={() => setFormOpen(false)}
        onSaved={invalidate}
      />
      <ApproveExpenseModal
        request={approvingRequest}
        onClose={() => setApprovingRequest(null)}
        onApproved={invalidate}
      />
      <MarkExpensePaidModal
        request={payingRequest}
        onClose={() => setPayingRequest(null)}
        onPaid={invalidate}
      />
      <RejectExpenseModal
        request={rejectingRequest}
        onClose={() => setRejectingRequest(null)}
        onRejected={invalidate}
      />
    </div>
  );
}
