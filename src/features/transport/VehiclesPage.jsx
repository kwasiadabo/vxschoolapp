import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchVehicles, createVehicle, updateVehicle, deleteVehicle, sendPickupAlert,
} from './api';
import { fetchStaff } from '../staff/api';
import { SearchableSelect } from '../../components/SearchableSelect';
import { formatGHS } from '../../lib/formatCurrency';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { SendIcon, PencilIcon, TrashIcon, TransportIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];
const emptyForm = {
  name: '', registrationNumber: '', capacity: '', driverStaffId: '', status: 'ACTIVE', termlyFee: '', monthlyFee: '',
};

function toPesewasOrNull(value) {
  if (value === '' || value === undefined || value === null) return null;
  const pesewas = Math.round(Number(value) * 100);
  return Number.isNaN(pesewas) ? null : pesewas;
}

// Setup for the school's transport fleet — vehicles, capacity, an assigned
// driver, and this vehicle's termly/monthly transport fee rate (what a
// student subscribed to it gets invoiced, see the Billing page).
export function VehiclesPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [newForm, setNewForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(emptyForm);

  const { data: vehicles = EMPTY_ARRAY, isLoading } = useQuery({ queryKey: ['vehicles'], queryFn: fetchVehicles });
  const { data: staff = EMPTY_ARRAY } = useQuery({ queryKey: ['staff', 'ACTIVE'], queryFn: () => fetchStaff('ACTIVE') });

  const driverOptions = staff.map((s) => ({ value: s.id, label: `${s.fullName}${s.position ? ` (${s.position})` : ''}` }));

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['vehicles'] });

  const createMutation = useMutation({
    mutationFn: createVehicle,
    onSuccess: () => {
      invalidate();
      setNewForm(emptyForm);
      toast.success('Vehicle added.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to add vehicle.')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updateVehicle(id, payload),
    onSuccess: () => {
      invalidate();
      setEditingId(null);
      toast.success('Vehicle updated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update vehicle.')),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteVehicle,
    onSuccess: () => {
      invalidate();
      toast.success('Vehicle removed.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to remove vehicle.')),
  });

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newForm.name.trim() || !newForm.registrationNumber.trim() || !newForm.capacity) return;
    createMutation.mutate({
      name: newForm.name.trim(),
      registrationNumber: newForm.registrationNumber.trim(),
      capacity: Number(newForm.capacity),
      driverStaffId: newForm.driverStaffId || null,
      status: newForm.status,
      termlyFeePesewas: toPesewasOrNull(newForm.termlyFee),
      monthlyFeePesewas: toPesewasOrNull(newForm.monthlyFee),
    });
  };

  const handleStartEdit = (vehicle) => {
    setEditingId(vehicle.id);
    setEditForm({
      name: vehicle.name,
      registrationNumber: vehicle.registrationNumber,
      capacity: String(vehicle.capacity),
      driverStaffId: vehicle.driverStaffId || '',
      status: vehicle.status,
      termlyFee: vehicle.termlyFeePesewas != null ? String(vehicle.termlyFeePesewas / 100) : '',
      monthlyFee: vehicle.monthlyFeePesewas != null ? String(vehicle.monthlyFeePesewas / 100) : '',
    });
  };

  const handleCancelEdit = () => setEditingId(null);

  const handleSaveEdit = (e, vehicleId) => {
    e.preventDefault();
    if (!editForm.name.trim() || !editForm.registrationNumber.trim() || !editForm.capacity) return;
    updateMutation.mutate({
      id: vehicleId,
      name: editForm.name.trim(),
      registrationNumber: editForm.registrationNumber.trim(),
      capacity: Number(editForm.capacity),
      driverStaffId: editForm.driverStaffId || null,
      status: editForm.status,
      termlyFeePesewas: toPesewasOrNull(editForm.termlyFee),
      monthlyFeePesewas: toPesewasOrNull(editForm.monthlyFee),
    });
  };

  const handleDelete = async (vehicle) => {
    const ok = await confirm({
      title: 'Remove this vehicle?',
      message: `Remove "${vehicle.name}"? This only works if no students are currently enrolled on it.`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(vehicle.id);
  };

  const alertMutation = useMutation({
    mutationFn: sendPickupAlert,
    onSuccess: (summary) => {
      const parts = [`${summary.sent} sent`];
      if (summary.failed > 0) parts.push(`${summary.failed} failed`);
      if (summary.skippedNoContact > 0) parts.push(`${summary.skippedNoContact} with no parent contact`);
      if (summary.skippedNoPickupPoint > 0) parts.push(`${summary.skippedNoPickupPoint} with no pickup point set`);
      toast.success(`Pickup alert sent — ${parts.join(', ')}.`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to send pickup alert.')),
  });

  const handleSendAlert = async (vehicle) => {
    const ok = await confirm({
      title: 'Send pickup alert?',
      message: `Text every enrolled student's parent on "${vehicle.name}" their pickup point and time now.`,
      confirmLabel: 'Send alert',
    });
    if (!ok) return;
    alertMutation.mutate(vehicle.id);
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><TransportIcon /></span>
        <div className="page-header-text">
          <h2>Vehicles</h2>
          <p className="page-subhead">
            The school's transport fleet — buses and vans, their seat capacity, and the driver assigned to each. Student
            assignments and seat availability are managed on the Transport Subscriptions page. Add a vehicle here
            first, then set up its routes and pickup points under Transport → Routes.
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
      <form className="inline-form" onSubmit={handleAdd}>
        <div className="form-field">
          <label htmlFor="vehicle-name">Add a vehicle</label>
          <input
            id="vehicle-name"
            placeholder="e.g. Bus 1"
            value={newForm.name}
            onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
            disabled={createMutation.isPending}
          />
        </div>
        <div className="form-field">
          <label htmlFor="vehicle-reg">Registration no.</label>
          <input
            id="vehicle-reg"
            placeholder="e.g. GT 1234-24"
            value={newForm.registrationNumber}
            onChange={(e) => setNewForm({ ...newForm, registrationNumber: e.target.value })}
            disabled={createMutation.isPending}
          />
        </div>
        <div className="form-field">
          <label htmlFor="vehicle-capacity">Capacity</label>
          <input
            id="vehicle-capacity"
            type="number"
            min="1"
            step="1"
            value={newForm.capacity}
            onChange={(e) => setNewForm({ ...newForm, capacity: e.target.value })}
            disabled={createMutation.isPending}
          />
        </div>
        <div className="form-field">
          <label id="vehicle-driver-label">Driver</label>
          <SearchableSelect
            options={driverOptions}
            value={newForm.driverStaffId}
            onChange={(id) => setNewForm({ ...newForm, driverStaffId: id })}
            placeholder="Select driver (optional)"
            disabled={createMutation.isPending}
            ariaLabelledBy="vehicle-driver-label"
          />
        </div>
        <div className="form-field">
          <label htmlFor="vehicle-termly-fee">Termly fee (GH₵)</label>
          <input
            id="vehicle-termly-fee"
            type="number"
            min="0"
            step="0.01"
            placeholder="Optional"
            value={newForm.termlyFee}
            onChange={(e) => setNewForm({ ...newForm, termlyFee: e.target.value })}
            disabled={createMutation.isPending}
          />
        </div>
        <div className="form-field">
          <label htmlFor="vehicle-monthly-fee">Monthly fee (GH₵)</label>
          <input
            id="vehicle-monthly-fee"
            type="number"
            min="0"
            step="0.01"
            placeholder="Optional"
            value={newForm.monthlyFee}
            onChange={(e) => setNewForm({ ...newForm, monthlyFee: e.target.value })}
            disabled={createMutation.isPending}
          />
        </div>
        <button type="submit" disabled={createMutation.isPending || !newForm.name.trim() || !newForm.registrationNumber.trim() || !newForm.capacity}>
          Add vehicle
        </button>
      </form>
        </PageCard.Header>

        <PageCard.Body flush>
      {isLoading ? (
        <p style={{ padding: '24px' }}>Loading…</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>#</th><th>Name</th><th>Registration</th><th>Seats</th><th>Driver</th><th>Status</th>
                <th className="cell-amount">Termly fee</th><th className="cell-amount">Monthly fee</th><th></th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map((vehicle, index) => {
                const isFull = vehicle.enrolledCount >= vehicle.capacity;
                return (
                  <tr key={vehicle.id}>
                    <td className="cell-muted">{index + 1}</td>
                    {editingId === vehicle.id ? (
                      <td colSpan={8}>
                        <form className="inline-form" onSubmit={(e) => handleSaveEdit(e, vehicle.id)}>
                          <input
                            value={editForm.name}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
                            disabled={updateMutation.isPending}
                            autoFocus
                          />
                          <input
                            value={editForm.registrationNumber}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, registrationNumber: e.target.value }))}
                            disabled={updateMutation.isPending}
                          />
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={editForm.capacity}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, capacity: e.target.value }))}
                            disabled={updateMutation.isPending}
                          />
                          <select
                            value={editForm.driverStaffId}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, driverStaffId: e.target.value }))}
                            disabled={updateMutation.isPending}
                          >
                            <option value="">No driver</option>
                            {driverOptions.map((o) => (
                              <option key={o.value} value={o.value}>{o.label}</option>
                            ))}
                          </select>
                          <select
                            value={editForm.status}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, status: e.target.value }))}
                            disabled={updateMutation.isPending}
                          >
                            <option value="ACTIVE">Active</option>
                            <option value="INACTIVE">Inactive</option>
                          </select>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="Termly fee"
                            value={editForm.termlyFee}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, termlyFee: e.target.value }))}
                            disabled={updateMutation.isPending}
                          />
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="Monthly fee"
                            value={editForm.monthlyFee}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, monthlyFee: e.target.value }))}
                            disabled={updateMutation.isPending}
                          />
                          <button type="submit" disabled={updateMutation.isPending || !editForm.name.trim()}>
                            Save
                          </button>
                          <button type="button" onClick={handleCancelEdit} disabled={updateMutation.isPending}>
                            Cancel
                          </button>
                        </form>
                      </td>
                    ) : (
                      <>
                        <td>{vehicle.name}</td>
                        <td className="cell-muted">{vehicle.registrationNumber}</td>
                        <td>
                          {vehicle.enrolledCount}/{vehicle.capacity}
                          {isFull && <span className="badge badge-status-withdrawn" style={{ marginLeft: 8 }}>Full</span>}
                        </td>
                        <td className="cell-muted">{vehicle.driver?.fullName || 'Not assigned'}</td>
                        <td>
                          <span className={`badge ${vehicle.status === 'ACTIVE' ? 'badge-status-active' : 'badge-status-withdrawn'}`}>
                            {vehicle.status === 'ACTIVE' ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="cell-amount">{vehicle.termlyFeePesewas != null ? formatGHS(vehicle.termlyFeePesewas) : '—'}</td>
                        <td className="cell-amount">{vehicle.monthlyFeePesewas != null ? formatGHS(vehicle.monthlyFeePesewas) : '—'}</td>
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-export"
                              onClick={() => handleSendAlert(vehicle)}
                              disabled={alertMutation.isPending || vehicle.enrolledCount === 0}
                              aria-label={`Send pickup alert for ${vehicle.name}`}
                              title={vehicle.enrolledCount === 0 ? 'No students enrolled on this vehicle yet' : 'Send alert'}
                            >
                              <SendIcon />
                            </button>
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-edit"
                              onClick={() => handleStartEdit(vehicle)}
                              aria-label={`Edit ${vehicle.name}`}
                              title="Edit"
                            >
                              <PencilIcon />
                            </button>
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-delete"
                              onClick={() => handleDelete(vehicle)}
                              aria-label={`Remove ${vehicle.name}`}
                              title="Remove"
                            >
                              <TrashIcon />
                            </button>
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
              {vehicles.length === 0 && (
                <tr>
                  <td colSpan={9} className="cell-muted">No vehicles yet — add one above.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
