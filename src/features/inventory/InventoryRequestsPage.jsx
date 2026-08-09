import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchInventoryRequests, fetchInventoryItems, deleteInventoryRequest,
} from './api';
import { InventoryRequestFormModal } from './InventoryRequestFormModal';
import { ApproveInventoryModal } from './ApproveInventoryModal';
import { RejectInventoryModal } from './RejectInventoryModal';
import { IssueInventoryModal } from './IssueInventoryModal';
import { formatDate } from '../../lib/formatDate';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PencilIcon, CloseIcon, CheckIcon, SwapIcon, InventoryIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];
const STATUS_LABELS = { PENDING: 'Pending', APPROVED: 'Approved', REJECTED: 'Rejected' };
const STATUS_BADGE_CLASS = {
  PENDING: 'badge-status-open', APPROVED: 'badge-status-active', REJECTED: 'badge-status-withdrawn',
};

export function InventoryRequestsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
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
  const [rejectingRequest, setRejectingRequest] = useState(null);
  const [issuingRequest, setIssuingRequest] = useState(null);

  const { data: requests = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['inventory-requests'],
    queryFn: () => fetchInventoryRequests(),
  });
  const { data: inventoryItems = EMPTY_ARRAY } = useQuery({
    queryKey: ['inventory-items'],
    queryFn: fetchInventoryItems,
  });

  const filteredRequests = useMemo(() => {
    let list = requests;
    if (statusFilter !== 'all') list = list.filter((r) => r.status === statusFilter);
    const query = search.trim().toLowerCase();
    if (query) {
      list = list.filter((r) => (
        r.purpose.toLowerCase().includes(query) || r.InventoryItem?.name.toLowerCase().includes(query)
      ));
    }
    return list;
  }, [requests, statusFilter, search]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['inventory-requests'] });
    queryClient.invalidateQueries({ queryKey: ['inventory-items'] });
  };

  const deleteMutation = useMutation({
    mutationFn: deleteInventoryRequest,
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
      title: isVoid ? 'Void this approved request?' : 'Cancel this request?',
      message: isVoid
        ? `This permanently removes the request for "${request.InventoryItem?.name}". This cannot be undone.`
        : `Cancel the request for "${request.InventoryItem?.name}"?`,
      confirmLabel: isVoid ? 'Void request' : 'Cancel request',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(request.id);
  };

  const isSaving = deleteMutation.isPending;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><InventoryIcon /></span>
        <div>
          <h2>Inventory Requests</h2>
          <p className="page-subhead">
            Every consumable request, from submission through approval and issue. A request only leaves the store once a
            school admin or head teacher approves it and it&apos;s issued — nobody can approve their own request.
            Approving and issuing are two separate steps, so an approved request can still be waiting for stock to be
            handed over.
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
          <div className="fee-amount-scope-row">
            <div className="form-field">
              <label htmlFor="inventory-requests-search">Search</label>
              <input
                id="inventory-requests-search"
                className="filter-search"
                placeholder="Search by item or purpose"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inventory-requests-status">Status</label>
              <select id="inventory-requests-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">All statuses</option>
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>
          </div>
          {canRequest && (
            <div className="page-header-actions">
              <button type="button" onClick={handleNewRequest}>New request</button>
            </div>
          )}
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
                    <th>Item</th>
                    <th>Qty</th>
                    <th>Purpose</th>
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
                        <td>{formatDate(request.createdAt)}</td>
                        <td>{request.InventoryItem?.name || '—'}</td>
                        <td>{request.quantity} {request.InventoryItem?.unit}</td>
                        <td>{request.purpose}</td>
                        <td className="cell-muted">{request.requestedBy?.fullName || request.requestedBy?.email}</td>
                        <td>
                          <span className={`badge ${STATUS_BADGE_CLASS[request.status]}`}>
                            {STATUS_LABELS[request.status]}
                          </span>
                        </td>
                        <td className="cell-muted">
                          {request.status === 'APPROVED' && request.fulfilmentStatus === 'ISSUED' && (
                            <>Issued {formatDate(request.issuedAt)} by {request.issuedBy?.fullName || request.issuedBy?.email}</>
                          )}
                          {request.status === 'APPROVED' && request.fulfilmentStatus === 'UNFULFILLED' && 'Awaiting issue'}
                          {request.status === 'REJECTED' && `"${request.rejectionReason}"`}
                        </td>
                        <td>
                          <div className="row-actions">
                            {request.status === 'PENDING' && (isOwn || isSchoolAdmin) && (
                              <>
                                <button
                                  type="button"
                                  className="row-icon-btn row-icon-btn-edit"
                                  onClick={() => handleEdit(request)}
                                  aria-label={`Edit request for ${request.InventoryItem?.name}`}
                                  title="Edit"
                                >
                                  <PencilIcon />
                                </button>
                                <button
                                  type="button"
                                  className="row-icon-btn row-icon-btn-cancel"
                                  onClick={() => handleDelete(request)}
                                  disabled={isSaving}
                                  aria-label={`Cancel request for ${request.InventoryItem?.name}`}
                                  title="Cancel"
                                >
                                  <CloseIcon />
                                </button>
                              </>
                            )}
                            {request.status === 'PENDING' && canApprove && canActOnThis && (
                              <>
                                <button
                                  type="button"
                                  className="row-icon-btn row-icon-btn-approve"
                                  onClick={() => setApprovingRequest(request)}
                                  aria-label={`Approve request for ${request.InventoryItem?.name}`}
                                  title="Approve"
                                >
                                  <CheckIcon />
                                </button>
                                <button
                                  type="button"
                                  className="row-icon-btn row-icon-btn-reject"
                                  onClick={() => setRejectingRequest(request)}
                                  aria-label={`Reject request for ${request.InventoryItem?.name}`}
                                  title="Reject"
                                >
                                  <CloseIcon />
                                </button>
                              </>
                            )}
                            {request.status === 'PENDING' && canApprove && !canActOnThis && (
                              <span className="cell-muted">Awaiting another approver</span>
                            )}
                            {request.status === 'APPROVED' && request.fulfilmentStatus === 'UNFULFILLED' && canApprove && (
                              <button
                                type="button"
                                className="row-icon-btn row-icon-btn-transfer"
                                onClick={() => setIssuingRequest(request)}
                                aria-label={`Issue ${request.InventoryItem?.name}`}
                                title="Issue"
                              >
                                <SwapIcon />
                              </button>
                            )}
                            {request.status === 'APPROVED' && request.fulfilmentStatus === 'UNFULFILLED' && isSchoolAdmin && (
                              <button
                                type="button"
                                className="row-icon-btn row-icon-btn-void"
                                onClick={() => handleDelete(request)}
                                disabled={isSaving}
                                aria-label={`Void request for ${request.InventoryItem?.name}`}
                                title="Void"
                              >
                                <CloseIcon />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredRequests.length === 0 && (
                    <tr>
                      <td colSpan={9} className="cell-muted">No inventory requests match this filter.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <InventoryRequestFormModal
        open={formOpen}
        request={editingRequest}
        inventoryItems={inventoryItems}
        onClose={() => setFormOpen(false)}
        onSaved={invalidate}
      />
      <ApproveInventoryModal
        request={approvingRequest}
        onClose={() => setApprovingRequest(null)}
        onApproved={invalidate}
      />
      <RejectInventoryModal
        request={rejectingRequest}
        onClose={() => setRejectingRequest(null)}
        onRejected={invalidate}
      />
      <IssueInventoryModal
        request={issuingRequest}
        onClose={() => setIssuingRequest(null)}
        onIssued={invalidate}
      />
    </div>
  );
}
