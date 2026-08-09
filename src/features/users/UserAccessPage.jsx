import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchRolePermissions, updateRolePermissions, fetchRoles, createRole, deleteRole,
} from './api';
import {
  ROLE_LABELS, LEVELS, LEVEL_LABELS, LEVEL_DESCRIPTIONS, PERMISSION_MODULES, roleDisplayLabel,
} from '../../lib/permissions';
import { Modal } from '../../components/Modal';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, ShieldIcon } from '../../app/AppLayout';

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m2 0-.7 12.1a2 2 0 0 1-2 1.9H9.7a2 2 0 0 1-2-1.9L7 7h10Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const emptyRoleForm = { name: '', description: '' };

function InfoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 11v5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="7.8" r="0.9" fill="currentColor" />
    </svg>
  );
}

// Fixed, non-editable reference row/column — see backend/src/config/
// permissions.js's comment block on what's deliberately excluded from the
// matrix: SCHOOL_ADMIN always has full access, and Users & User Access
// itself always stays SCHOOL_ADMIN-only, so a school can never delegate
// away its own admin access or user management.
const ADMIN_ROLE = 'SCHOOL_ADMIN';
const USERS_MODULE_LABEL = 'Users & User Access';

function keyOf(role, moduleKey) {
  return `${role}:${moduleKey}`;
}

// One row per module, with a group-subheading row inserted whenever the
// group changes — flattened up front so the render below is a single flat
// .map with no nested-fragment key issues. Takes the already-filtered module
// list so a search that narrows it down doesn't leave an empty group header
// behind with no rows under it.
function buildRows(modules) {
  const rows = [];
  let lastGroup = null;
  modules.forEach((mod) => {
    if (mod.group !== lastGroup) {
      rows.push({ type: 'group', key: `group-${mod.group}`, label: mod.group });
      lastGroup = mod.group;
    }
    rows.push({ type: 'module', key: mod.key, mod });
  });
  return rows;
}

export function UserAccessPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState(null); // null until the first load resolves
  const [search, setSearch] = useState('');
  const [addRoleOpen, setAddRoleOpen] = useState(false);
  const [roleForm, setRoleForm] = useState(emptyRoleForm);

  const { data, isLoading } = useQuery({
    queryKey: ['role-permissions'],
    queryFn: fetchRolePermissions,
  });

  const { data: roleList = [] } = useQuery({
    queryKey: ['roles'],
    queryFn: fetchRoles,
  });
  const roleMeta = useMemo(() => new Map(roleList.map((role) => [role.name, role])), [roleList]);

  useEffect(() => {
    if (!data) return;
    setEdits(new Map(data.permissions.map((row) => [keyOf(row.role, row.moduleKey), row.level])));
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: (permissions) => updateRolePermissions(permissions),
    onSuccess: (result) => {
      setEdits(new Map(result.permissions.map((row) => [keyOf(row.role, row.moduleKey), row.level])));
      toast.success('Access updated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update access.')),
  });

  const createRoleMutation = useMutation({
    mutationFn: (payload) => createRole(payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      queryClient.invalidateQueries({ queryKey: ['role-permissions'] });
      setAddRoleOpen(false);
      setRoleForm(emptyRoleForm);
      toast.success(`"${roleDisplayLabel(created.name)}" added — set its access below and save.`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to add role.')),
  });

  const deleteRoleMutation = useMutation({
    mutationFn: (roleId) => deleteRole(roleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      queryClient.invalidateQueries({ queryKey: ['role-permissions'] });
      toast.success('Role removed.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to remove role.')),
  });

  const handleAddRole = (e) => {
    e.preventDefault();
    if (!roleForm.name.trim()) return;
    createRoleMutation.mutate(roleForm);
  };

  const handleDeleteRole = async (role) => {
    const ok = await confirm({
      title: 'Remove this role?',
      message: `Remove "${roleDisplayLabel(role.name)}"? This can't be undone, and it can't be removed while any user still has it.`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    deleteRoleMutation.mutate(role.id);
  };

  const roles = useMemo(() => data?.roles || [], [data]);

  const setLevel = (role, moduleKey, level) => {
    setEdits((prev) => new Map(prev).set(keyOf(role, moduleKey), level));
  };

  const handleSave = () => {
    const permissions = [];
    roles.forEach((role) => {
      PERMISSION_MODULES.forEach((mod) => {
        permissions.push({ role, moduleKey: mod.key, level: edits.get(keyOf(role, mod.key)) || 'NONE' });
      });
    });
    saveMutation.mutate(permissions);
  };

  const ready = !isLoading && edits;

  const query = search.trim().toLowerCase();
  const filteredModules = query
    ? PERMISSION_MODULES.filter((mod) => mod.label.toLowerCase().includes(query))
    : PERMISSION_MODULES;
  const rows = buildRows(filteredModules);
  const showUsersRow = !query || USERS_MODULE_LABEL.toLowerCase().includes(query);

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><ShieldIcon /></span>
        <div className="page-header-text">
          <h2>User Access</h2>
          <p className="page-subhead">
            What each role can access across the app, module by module — change a role&apos;s level for any
            module and save. System Admin always has full access and can&apos;t be changed here, so you can
            never lock yourself out.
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
          <div className="permission-header-content">
            <h3 className="permission-legend-title">
              <InfoIcon />
              Access levels
            </h3>
            <dl className="permission-legend">
              {LEVELS.map((level) => (
                <div className="permission-legend-item" key={level}>
                  <dt>{LEVEL_LABELS[level]}</dt>
                  <dd>{LEVEL_DESCRIPTIONS[level]}</dd>
                </div>
              ))}
            </dl>
            <p className="form-field-hint">
              Each level includes everything the ones before it can do — Manage also covers everything Contribute
              and View allow, not just its own extra actions.
            </p>

            <div className="table-toolbar">
              <input
                className="table-search"
                placeholder="Search modules"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button type="button" onClick={() => setSearch('')}>Clear search</button>
              )}
              <div className="table-toolbar-actions">
                <button type="button" onClick={() => setAddRoleOpen(true)}>
                  <PlusIcon />
                  Add role
                </button>
                <button type="button" onClick={handleSave} disabled={!ready || saveMutation.isPending}>
                  {saveMutation.isPending ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </div>
          </div>
        </PageCard.Header>

        <PageCard.Body flush>
          {!ready ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : (
            <div className="table-scroll permission-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Module</th>
                    <th>{ROLE_LABELS[ADMIN_ROLE]}</th>
                    {roles.map((role) => {
                      const meta = roleMeta.get(role);
                      return (
                        <th key={role}>
                          <span className="permission-role-header">
                            {roleDisplayLabel(role)}
                            {meta?.isCustom && (
                              <button
                                type="button"
                                className="permission-role-delete"
                                onClick={() => handleDeleteRole(meta)}
                                disabled={deleteRoleMutation.isPending}
                                aria-label={`Remove role ${roleDisplayLabel(role)}`}
                                title="Remove role"
                              >
                                <TrashIcon />
                              </button>
                            )}
                          </span>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    row.type === 'group' ? (
                      <tr className="table-group-row" key={row.key}>
                        <td colSpan={2 + roles.length}>{row.label}</td>
                      </tr>
                    ) : (
                      <tr key={row.key}>
                        <td>{row.mod.label}</td>
                        <td className="permission-cell permission-cell-fixed">Full access</td>
                        {roles.map((role) => (
                          <td className="permission-cell" key={role}>
                            <select
                              value={edits.get(keyOf(role, row.mod.key)) || 'NONE'}
                              onChange={(e) => setLevel(role, row.mod.key, e.target.value)}
                              disabled={saveMutation.isPending}
                              aria-label={`${roleDisplayLabel(role)} access to ${row.mod.label}`}
                            >
                              {LEVELS.map((level) => (
                                <option key={level} value={level}>{LEVEL_LABELS[level]}</option>
                              ))}
                            </select>
                          </td>
                        ))}
                      </tr>
                    )
                  ))}

                  {showUsersRow && (
                    <>
                      <tr className="table-group-row">
                        <td colSpan={2 + roles.length}>Administration</td>
                      </tr>
                      <tr>
                        <td>{USERS_MODULE_LABEL}</td>
                        <td className="permission-cell permission-cell-fixed">Full access</td>
                        {roles.map((role) => (
                          <td className="permission-cell permission-cell-fixed" key={role}>Admin only</td>
                        ))}
                      </tr>
                    </>
                  )}

                  {rows.length === 0 && !showUsersRow && (
                    <tr>
                      <td colSpan={2 + roles.length} className="cell-muted">No modules match this search.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <Modal
        open={addRoleOpen}
        onClose={() => { setAddRoleOpen(false); setRoleForm(emptyRoleForm); }}
        title="Add role"
      >
        <form className="modal-form" onSubmit={handleAddRole}>
          <div className="form-field">
            <label htmlFor="role-name">Role name</label>
            <input
              id="role-name"
              placeholder="e.g. Librarian"
              value={roleForm.name}
              onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
              disabled={createRoleMutation.isPending}
              required
            />
            <p className="form-field-hint">
              Stored as {roleForm.name.trim() ? roleForm.name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') : 'LIKE_THIS'} — starts
              with no access to anything; set its levels in the matrix once it&apos;s added.
            </p>
          </div>
          <div className="form-field">
            <label htmlFor="role-description">Description (optional)</label>
            <input
              id="role-description"
              placeholder="What this role is for"
              value={roleForm.description}
              onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
              disabled={createRoleMutation.isPending}
            />
          </div>
          <div className="modal-actions">
            <button
              type="button"
              onClick={() => { setAddRoleOpen(false); setRoleForm(emptyRoleForm); }}
              disabled={createRoleMutation.isPending}
            >
              Cancel
            </button>
            <button type="submit" disabled={createRoleMutation.isPending || !roleForm.name.trim()}>
              {createRoleMutation.isPending ? 'Adding…' : 'Add role'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
