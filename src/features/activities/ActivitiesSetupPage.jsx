import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchActivities, createActivity, updateActivity, deleteActivity } from './api';
import { fetchLevels } from '../academic/api';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PencilIcon, TrashIcon, PuzzleIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];
const emptyForm = { domain: '', name: '', description: '' };

// Pre-school (Nursery/KG category codes, unchanged internally) only —
// Primary/JHS are assessed on Subjects instead (see reportCards/service.js's
// isEarlyYearsCategory switch).
const EARLY_YEARS_CATEGORIES = ['NURSERY', 'KG'];

export function ActivitiesSetupPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const { hasRole } = useAuth();
  const isSchoolAdmin = hasRole('SCHOOL_ADMIN');

  const [levelId, setLevelId] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(emptyForm);

  const { data: levels = EMPTY_ARRAY } = useQuery({ queryKey: ['levels'], queryFn: fetchLevels });
  const earlyYearsLevels = useMemo(
    () => levels.filter((l) => EARLY_YEARS_CATEGORIES.includes(l.category)),
    [levels],
  );

  useEffect(() => {
    if (!levelId && earlyYearsLevels.length > 0) setLevelId(earlyYearsLevels[0].id);
  }, [earlyYearsLevels, levelId]);

  const activitiesQueryKey = ['activities', levelId];
  const { data: activities = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: activitiesQueryKey,
    queryFn: () => fetchActivities(levelId),
    enabled: !!levelId,
  });

  // Grouped by domain, preserving the server's domain/sequenceOrder sort.
  const groups = useMemo(() => {
    const byDomain = new Map();
    activities.forEach((activity) => {
      if (!byDomain.has(activity.domain)) byDomain.set(activity.domain, []);
      byDomain.get(activity.domain).push(activity);
    });
    return [...byDomain.entries()];
  }, [activities]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: activitiesQueryKey });

  const createMutation = useMutation({
    mutationFn: createActivity,
    onSuccess: () => {
      invalidate();
      setForm({ ...emptyForm, domain: form.domain });
      toast.success('Activity added.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to add activity.')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ activityId, payload }) => updateActivity(activityId, payload),
    onSuccess: () => {
      invalidate();
      setEditingId(null);
      toast.success('Activity updated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update activity.')),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteActivity,
    onSuccess: () => {
      invalidate();
      toast.success('Activity deleted.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to delete activity.')),
  });

  const startEditing = (activity) => {
    setEditingId(activity.id);
    setEditForm({ domain: activity.domain, name: activity.name, description: activity.description || '' });
  };

  const handleDelete = async (activity) => {
    const ok = await confirm({
      title: 'Delete this activity?',
      message: `Delete "${activity.name}"? This also removes every student's rating for it.`,
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(activity.id);
  };

  return (
    <div className="activities-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><PuzzleIcon /></span>
        <div className="page-header-text">
          <h2>Pre-school Activities</h2>
          <p className="page-subhead">
            Set up the developmental activities each class rates students against — grouped by domain (e.g. Language &amp;
            Literacy, Numeracy, Social Development). Set up once per level; every class in that level reuses the same list
            each term. Both class teachers and school admins can add or edit activities here; deleting one removes every
            student&apos;s rating for it, so that stays admin-only.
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
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!form.domain.trim() || !form.name.trim()) return;
              createMutation.mutate({
                levelId, domain: form.domain.trim(), name: form.name.trim(), description: form.description.trim() || undefined,
              });
            }}
          >
            <div className="form-field">
              <label htmlFor="activity-level">Level</label>
              <select id="activity-level" value={levelId} onChange={(e) => setLevelId(e.target.value)}>
                <option value="" disabled>Select level</option>
                {earlyYearsLevels.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            </div>

            {levelId && (
              <>
                <div className="form-field">
                  <label htmlFor="activity-domain">Domain</label>
                  <input
                    id="activity-domain"
                    placeholder="e.g. Numeracy"
                    value={form.domain}
                    onChange={(e) => setForm({ ...form, domain: e.target.value })}
                    required
                  />
                </div>
                <div className="form-field form-field-wide">
                  <label htmlFor="activity-name">Activity</label>
                  <input
                    id="activity-name"
                    placeholder="e.g. Can count from 1 to 10"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-field form-field-wide">
                  <label htmlFor="activity-description">Description (optional)</label>
                  <input
                    id="activity-description"
                    placeholder="Optional detail for teachers"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </div>
                <button type="submit" disabled={createMutation.isPending}>Add activity</button>
              </>
            )}
          </form>
        </PageCard.Header>

        <PageCard.Body flush>
          {!levelId ? (
            <p className="cell-muted" style={{ padding: '24px' }}>Select a level to manage its activities.</p>
          ) : isLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : groups.length === 0 ? (
            <p className="cell-muted" style={{ padding: '24px' }}>No activities set up for this level yet — add one above.</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>Domain</th><th>Activity</th><th>Description</th><th></th></tr>
                </thead>
                <tbody>
                  {groups.map(([domain, domainActivities]) => (
                    domainActivities.map((activity, index) => (
                      <tr key={activity.id}>
                        {editingId === activity.id ? (
                          <>
                            <td>
                              <input
                                value={editForm.domain}
                                onChange={(e) => setEditForm({ ...editForm, domain: e.target.value })}
                                disabled={updateMutation.isPending}
                              />
                            </td>
                            <td>
                              <input
                                value={editForm.name}
                                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                disabled={updateMutation.isPending}
                              />
                            </td>
                            <td>
                              <input
                                value={editForm.description}
                                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                                disabled={updateMutation.isPending}
                              />
                            </td>
                            <td>
                              <div className="row-actions">
                                <button
                                  type="button"
                                  disabled={updateMutation.isPending}
                                  onClick={() => updateMutation.mutate({ activityId: activity.id, payload: editForm })}
                                >
                                  Save
                                </button>
                                <button type="button" onClick={() => setEditingId(null)}>Cancel</button>
                              </div>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className={index === 0 ? '' : 'cell-muted'}>{index === 0 ? domain : ''}</td>
                            <td>{activity.name}</td>
                            <td className="cell-muted">{activity.description || '—'}</td>
                            <td>
                              <div className="row-actions">
                                <button
                                  type="button"
                                  className="row-icon-btn row-icon-btn-edit"
                                  onClick={() => startEditing(activity)}
                                  aria-label={`Edit ${activity.name}`}
                                  title="Edit"
                                >
                                  <PencilIcon />
                                </button>
                                {isSchoolAdmin && (
                                  <button
                                    type="button"
                                    className="row-icon-btn row-icon-btn-delete"
                                    onClick={() => handleDelete(activity)}
                                    aria-label={`Delete ${activity.name}`}
                                    title="Delete"
                                  >
                                    <TrashIcon />
                                  </button>
                                )}
                              </div>
                            </td>
                          </>
                        )}
                      </tr>
                    ))
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
