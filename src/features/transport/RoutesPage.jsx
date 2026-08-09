import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchRoutes, createRoute, updateRoute, deleteRoute,
  createPickupPoint, updatePickupPoint, deletePickupPoint, fetchVehicles,
} from './api';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PencilIcon, TrashIcon, RouteIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];
const emptyRouteForm = { vehicleId: '', name: '', notes: '' };
const emptyPointForm = { name: '', scheduledTime: '07:00', sequenceOrder: '0' };

// Setup for the pickup-alert SMS (see Vehicles > Send alert) — a route
// belongs to one vehicle, and its ordered pickup points are what the alert
// reads a student's stop + time from.
export function RoutesPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [routeForm, setRouteForm] = useState(emptyRouteForm);
  const [editingRouteId, setEditingRouteId] = useState(null);
  const [editRouteForm, setEditRouteForm] = useState(emptyRouteForm);
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [pointForm, setPointForm] = useState(emptyPointForm);
  const [editingPointId, setEditingPointId] = useState(null);
  const [editPointForm, setEditPointForm] = useState(emptyPointForm);

  const { data: vehicles = EMPTY_ARRAY } = useQuery({ queryKey: ['vehicles'], queryFn: fetchVehicles });
  const { data: routes = EMPTY_ARRAY, isLoading } = useQuery({ queryKey: ['transport-routes'], queryFn: () => fetchRoutes() });

  useEffect(() => {
    if (!selectedRouteId && routes.length > 0) setSelectedRouteId(routes[0].id);
    if (selectedRouteId && !routes.some((r) => r.id === selectedRouteId)) {
      setSelectedRouteId(routes.length > 0 ? routes[0].id : '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routes]);

  const selectedRoute = routes.find((r) => r.id === selectedRouteId);
  const pickupPoints = [...(selectedRoute?.PickupPoints || [])].sort((a, b) => a.sequenceOrder - b.sequenceOrder);

  const invalidateRoutes = () => queryClient.invalidateQueries({ queryKey: ['transport-routes'] });

  const createRouteMutation = useMutation({
    mutationFn: createRoute,
    onSuccess: (created) => {
      invalidateRoutes();
      setRouteForm(emptyRouteForm);
      setSelectedRouteId(created.id);
      toast.success('Route added.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to add route.')),
  });

  const updateRouteMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updateRoute(id, payload),
    onSuccess: () => {
      invalidateRoutes();
      setEditingRouteId(null);
      toast.success('Route updated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update route.')),
  });

  const deleteRouteMutation = useMutation({
    mutationFn: deleteRoute,
    onSuccess: () => {
      invalidateRoutes();
      toast.success('Route removed.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to remove route.')),
  });

  const createPointMutation = useMutation({
    mutationFn: createPickupPoint,
    onSuccess: () => {
      invalidateRoutes();
      setPointForm(emptyPointForm);
      toast.success('Pickup point added.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to add pickup point.')),
  });

  const updatePointMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updatePickupPoint(id, payload),
    onSuccess: () => {
      invalidateRoutes();
      setEditingPointId(null);
      toast.success('Pickup point updated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update pickup point.')),
  });

  const deletePointMutation = useMutation({
    mutationFn: deletePickupPoint,
    onSuccess: () => {
      invalidateRoutes();
      toast.success('Pickup point removed.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to remove pickup point.')),
  });

  const handleAddRoute = (e) => {
    e.preventDefault();
    if (!routeForm.vehicleId || !routeForm.name.trim()) return;
    createRouteMutation.mutate({
      vehicleId: routeForm.vehicleId, name: routeForm.name.trim(), notes: routeForm.notes.trim() || undefined,
    });
  };

  const handleStartEditRoute = (route) => {
    setEditingRouteId(route.id);
    setEditRouteForm({ vehicleId: route.vehicleId, name: route.name, notes: route.notes || '' });
  };

  const handleSaveEditRoute = (e, routeId) => {
    e.preventDefault();
    if (!editRouteForm.name.trim()) return;
    updateRouteMutation.mutate({ id: routeId, name: editRouteForm.name.trim(), notes: editRouteForm.notes.trim() || undefined });
  };

  const handleDeleteRoute = async (route) => {
    const ok = await confirm({
      title: 'Remove this route?',
      message: `Remove "${route.name}"? Its pickup points are removed too, and any student pointed at one just loses that detail.`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    deleteRouteMutation.mutate(route.id);
  };

  const handleAddPoint = (e) => {
    e.preventDefault();
    if (!selectedRouteId || !pointForm.name.trim() || !pointForm.scheduledTime) return;
    createPointMutation.mutate({
      routeId: selectedRouteId, name: pointForm.name.trim(), scheduledTime: pointForm.scheduledTime, sequenceOrder: Number(pointForm.sequenceOrder) || 0,
    });
  };

  const handleStartEditPoint = (point) => {
    setEditingPointId(point.id);
    setEditPointForm({ name: point.name, scheduledTime: point.scheduledTime, sequenceOrder: String(point.sequenceOrder) });
  };

  const handleSaveEditPoint = (e, pointId) => {
    e.preventDefault();
    if (!editPointForm.name.trim() || !editPointForm.scheduledTime) return;
    updatePointMutation.mutate({
      id: pointId, name: editPointForm.name.trim(), scheduledTime: editPointForm.scheduledTime, sequenceOrder: Number(editPointForm.sequenceOrder) || 0,
    });
  };

  const handleDeletePoint = async (point) => {
    const ok = await confirm({
      title: 'Remove this pickup point?',
      message: `Remove "${point.name}"? Students pointed at it just lose that detail.`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    deletePointMutation.mutate(point.id);
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><RouteIcon /></span>
        <div className="page-header-text">
          <h2>Routes</h2>
          <p className="page-subhead">
            Each vehicle can have one or more routes, and each route is an ordered list of pickup points with a scheduled
            time. This is what the pickup-alert SMS (on the Vehicles page) reads a student's stop from. Keep the
            sequence in actual driving order — that&apos;s also the order the roster displays.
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
          <form className="inline-form" onSubmit={handleAddRoute}>
            <div className="form-field">
              <label htmlFor="route-vehicle">Vehicle</label>
              <select
                id="route-vehicle"
                value={routeForm.vehicleId}
                onChange={(e) => setRouteForm({ ...routeForm, vehicleId: e.target.value })}
                disabled={createRouteMutation.isPending}
              >
                <option value="">Select vehicle</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="route-name">Route name</label>
              <input
                id="route-name"
                placeholder="e.g. Route 1 - East Legon / Spintex"
                value={routeForm.name}
                onChange={(e) => setRouteForm({ ...routeForm, name: e.target.value })}
                disabled={createRouteMutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="route-notes">Notes (optional)</label>
              <input
                id="route-notes"
                value={routeForm.notes}
                onChange={(e) => setRouteForm({ ...routeForm, notes: e.target.value })}
                disabled={createRouteMutation.isPending}
              />
            </div>
            <button type="submit" disabled={createRouteMutation.isPending || !routeForm.vehicleId || !routeForm.name.trim()}>
              Add route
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
                  <tr><th>#</th><th>Route</th><th>Vehicle</th><th>Stops</th><th>Notes</th><th></th></tr>
                </thead>
                <tbody>
                  {routes.map((route, index) => (
                    <tr key={route.id} className={route.id === selectedRouteId ? 'row-selected' : ''}>
                      <td className="cell-muted">{index + 1}</td>
                      {editingRouteId === route.id ? (
                        <td colSpan={5}>
                          <form className="inline-form" onSubmit={(e) => handleSaveEditRoute(e, route.id)}>
                            <input
                              value={editRouteForm.name}
                              onChange={(e) => setEditRouteForm((prev) => ({ ...prev, name: e.target.value }))}
                              disabled={updateRouteMutation.isPending}
                              autoFocus
                            />
                            <input
                              value={editRouteForm.notes}
                              onChange={(e) => setEditRouteForm((prev) => ({ ...prev, notes: e.target.value }))}
                              disabled={updateRouteMutation.isPending}
                            />
                            <button type="submit" disabled={updateRouteMutation.isPending || !editRouteForm.name.trim()}>Save</button>
                            <button type="button" onClick={() => setEditingRouteId(null)} disabled={updateRouteMutation.isPending}>Cancel</button>
                          </form>
                        </td>
                      ) : (
                        <>
                          <td>
                            <button type="button" className="link-button" onClick={() => setSelectedRouteId(route.id)}>{route.name}</button>
                          </td>
                          <td className="cell-muted">{route.Vehicle?.name || '—'}</td>
                          <td className="cell-muted">{route.PickupPoints?.length || 0}</td>
                          <td className="cell-muted">{route.notes || '—'}</td>
                          <td>
                            <div className="row-actions">
                              <button
                                type="button"
                                className="row-icon-btn row-icon-btn-edit"
                                onClick={() => handleStartEditRoute(route)}
                                aria-label={`Edit ${route.name}`}
                                title="Edit"
                              >
                                <PencilIcon />
                              </button>
                              <button
                                type="button"
                                className="row-icon-btn row-icon-btn-delete"
                                onClick={() => handleDeleteRoute(route)}
                                aria-label={`Remove ${route.name}`}
                                title="Remove"
                              >
                                <TrashIcon />
                              </button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                  {routes.length === 0 && (
                    <tr>
                      <td colSpan={6} className="cell-muted">No routes yet — add one above.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      {selectedRoute && (
        <PageCard>
          <PageCard.Header>
            <h3>Pickup points — {selectedRoute.name}</h3>
            <form className="inline-form" onSubmit={handleAddPoint}>
              <div className="form-field">
                <label htmlFor="point-name">Add a pickup point</label>
                <input
                  id="point-name"
                  placeholder="e.g. Spintex Junction"
                  value={pointForm.name}
                  onChange={(e) => setPointForm({ ...pointForm, name: e.target.value })}
                  disabled={createPointMutation.isPending}
                />
              </div>
              <div className="form-field">
                <label htmlFor="point-time">Time</label>
                <input
                  id="point-time"
                  type="time"
                  value={pointForm.scheduledTime}
                  onChange={(e) => setPointForm({ ...pointForm, scheduledTime: e.target.value })}
                  disabled={createPointMutation.isPending}
                />
              </div>
              <div className="form-field">
                <label htmlFor="point-order">Order</label>
                <input
                  id="point-order"
                  type="number"
                  step="1"
                  value={pointForm.sequenceOrder}
                  onChange={(e) => setPointForm({ ...pointForm, sequenceOrder: e.target.value })}
                  disabled={createPointMutation.isPending}
                />
              </div>
              <button type="submit" disabled={createPointMutation.isPending || !pointForm.name.trim() || !pointForm.scheduledTime}>
                Add pickup point
              </button>
            </form>
          </PageCard.Header>

          <PageCard.Body flush>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>#</th><th>Stop</th><th>Time</th><th>Order</th><th></th></tr>
                </thead>
                <tbody>
                  {pickupPoints.map((point, index) => (
                    <tr key={point.id}>
                      <td className="cell-muted">{index + 1}</td>
                      {editingPointId === point.id ? (
                        <td colSpan={4}>
                          <form className="inline-form" onSubmit={(e) => handleSaveEditPoint(e, point.id)}>
                            <input
                              value={editPointForm.name}
                              onChange={(e) => setEditPointForm((prev) => ({ ...prev, name: e.target.value }))}
                              disabled={updatePointMutation.isPending}
                              autoFocus
                            />
                            <input
                              type="time"
                              value={editPointForm.scheduledTime}
                              onChange={(e) => setEditPointForm((prev) => ({ ...prev, scheduledTime: e.target.value }))}
                              disabled={updatePointMutation.isPending}
                            />
                            <input
                              type="number"
                              step="1"
                              value={editPointForm.sequenceOrder}
                              onChange={(e) => setEditPointForm((prev) => ({ ...prev, sequenceOrder: e.target.value }))}
                              disabled={updatePointMutation.isPending}
                            />
                            <button type="submit" disabled={updatePointMutation.isPending || !editPointForm.name.trim()}>Save</button>
                            <button type="button" onClick={() => setEditingPointId(null)} disabled={updatePointMutation.isPending}>Cancel</button>
                          </form>
                        </td>
                      ) : (
                        <>
                          <td>{point.name}</td>
                          <td className="cell-muted">{point.scheduledTime}</td>
                          <td className="cell-muted">{point.sequenceOrder}</td>
                          <td>
                            <div className="row-actions">
                              <button
                                type="button"
                                className="row-icon-btn row-icon-btn-edit"
                                onClick={() => handleStartEditPoint(point)}
                                aria-label={`Edit ${point.name}`}
                                title="Edit"
                              >
                                <PencilIcon />
                              </button>
                              <button
                                type="button"
                                className="row-icon-btn row-icon-btn-delete"
                                onClick={() => handleDeletePoint(point)}
                                aria-label={`Remove ${point.name}`}
                                title="Remove"
                              >
                                <TrashIcon />
                              </button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                  {pickupPoints.length === 0 && (
                    <tr>
                      <td colSpan={4} className="cell-muted">No pickup points yet — add one above.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </PageCard.Body>
        </PageCard>
      )}
    </div>
  );
}
