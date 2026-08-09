import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchUsers, resetUserPassword, setUserStatus, updateUserRoles, fetchRoles,
} from './api';
import { formatDate } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { roleDisplayLabel } from '../../lib/permissions';
import { PencilIcon, CloseIcon, RepeatIcon, UndoIcon, UsersIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const emptyFilters = { search: '', status: 'all', role: 'all' };

function toggleRole(roles, role) {
  return roles.includes(role) ? roles.filter((r) => r !== role) : [...roles, role];
}

function RoleMultiSelect({
  roleOptions, roles, onChange, disabled, ariaLabelledBy,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const summary = roles.length
    ? roles.map((role) => roleDisplayLabel(role)).join(', ')
    : 'Select roles';

  return (
    <div className="role-multiselect" ref={containerRef}>
      <button
        type="button"
        className="role-multiselect-trigger"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={ariaLabelledBy}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="role-multiselect-summary">{summary}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="role-multiselect-panel" role="listbox" aria-multiselectable="true">
          {roleOptions.map((role) => (
            <label key={role.name} className="role-multiselect-option">
              <input
                type="checkbox"
                checked={roles.includes(role.name)}
                onChange={() => onChange(toggleRole(roles, role.name))}
              />
              {roleDisplayLabel(role.name)}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

export function UsersPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const [editingUserId, setEditingUserId] = useState(null);
  const [editRoles, setEditRoles] = useState([]);
  const [filters, setFilters] = useState(emptyFilters);
  const queryClient = useQueryClient();

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: fetchUsers,
  });

  const { data: roleOptions = [] } = useQuery({
    queryKey: ['roles'],
    queryFn: fetchRoles,
  });
  const roleNames = useMemo(() => roleOptions.map((role) => role.name), [roleOptions]);

  const filteredUsers = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return users.filter((user) => {
      if (query) {
        const matchesName = (user.fullName || '').toLowerCase().includes(query);
        const matchesEmail = user.email.toLowerCase().includes(query);
        if (!matchesName && !matchesEmail) return false;
      }
      if (filters.status !== 'all' && user.status !== filters.status) return false;
      if (filters.role !== 'all' && !user.roles.includes(filters.role)) return false;
      return true;
    });
  }, [users, filters]);

  const hasActiveFilters = filters.search || filters.status !== 'all' || filters.role !== 'all';

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['users'] });

  const statusMutation = useMutation({
    mutationFn: ({ userId, status }) => setUserStatus(userId, status),
    onSuccess: (_, { status }) => {
      invalidate();
      toast.success(status === 'active' ? 'Account restored.' : 'Account suspended.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to update account status.'));
    },
  });

  const resetMutation = useMutation({
    mutationFn: (userId) => resetUserPassword(userId),
    onSuccess: (result) => {
      invalidate();
      toast.success(
        `Password reset. Temporary password: "${result.defaultPassword}" — they'll be asked to change it at first login.`,
        { duration: 12000 },
      );
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to reset password.'));
    },
  });

  const rolesMutation = useMutation({
    mutationFn: ({ userId, roles }) => updateUserRoles(userId, roles),
    onSuccess: () => {
      invalidate();
      setEditingUserId(null);
      toast.success('Roles updated.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to update roles.'));
    },
  });

  const handleSuspendToggle = async (user) => {
    const nextStatus = user.status === 'active' ? 'disabled' : 'active';
    const verb = nextStatus === 'disabled' ? 'suspend' : 'restore';
    const ok = await confirm({
      title: `${verb === 'suspend' ? 'Suspend' : 'Restore'} this user?`,
      message: `Are you sure you want to ${verb} ${user.fullName || user.email}?`,
      confirmLabel: verb === 'suspend' ? 'Suspend' : 'Restore',
      tone: verb === 'suspend' ? 'danger' : 'default',
    });
    if (!ok) return;
    statusMutation.mutate({ userId: user.id, status: nextStatus });
  };

  const handleResetPassword = async (user) => {
    const ok = await confirm({
      title: 'Reset this password?',
      message: `Reset the password for ${user.fullName || user.email} to the default password?`,
      confirmLabel: 'Reset password',
    });
    if (!ok) return;
    resetMutation.mutate(user.id);
  };

  const startEditingRoles = (user) => {
    setEditingUserId(user.id);
    setEditRoles(user.roles.filter((role) => roleNames.includes(role)));
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><UsersIcon /></span>
        <div className="page-header-text">
          <h2>Users</h2>
          <p className="page-subhead">
            Accounts are created from a staff member&apos;s profile (Setup → Staff) or a student&apos;s linked parent —
            this page is for managing existing logins: roles, status, and password resets. Suspending an account
            blocks sign-in immediately without deleting it, so it can be restored later.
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
          <div className="table-toolbar">
            <input
              className="table-search"
              placeholder="Search by name or email"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            />
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
            </select>
            <select
              value={filters.role}
              onChange={(e) => setFilters({ ...filters, role: e.target.value })}
            >
              <option value="all">All roles</option>
              {roleOptions.map((role) => (
                <option key={role.name} value={role.name}>{roleDisplayLabel(role.name)}</option>
              ))}
            </select>
            {hasActiveFilters && (
              <button type="button" onClick={() => setFilters(emptyFilters)}>Clear filters</button>
            )}
          </div>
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
              <th>Name</th>
              <th>Email</th>
              <th>Roles</th>
              <th>Linked to</th>
              <th>Status</th>
              <th>Last login</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map((user, index) => (
              <tr key={user.id}>
                <td className="cell-muted">{index + 1}</td>
                <td>{user.fullName || '—'}</td>
                <td>{user.email}</td>
                <td>
                  {editingUserId === user.id ? (
                    <RoleMultiSelect
                      roleOptions={roleOptions}
                      roles={editRoles}
                      onChange={setEditRoles}
                      disabled={rolesMutation.isPending}
                    />
                  ) : (
                    user.roles.map((role) => (
                      <span className="badge" key={role}>
                        {roleDisplayLabel(role)}
                      </span>
                    ))
                  )}
                </td>
                <td className="cell-muted">
                  {user.hasParentLink && 'Parent'}
                  {user.hasStaffLink && 'Staff'}
                  {!user.hasParentLink && !user.hasStaffLink && '—'}
                </td>
                <td>{user.status}</td>
                <td className="cell-muted">{user.lastLoginAt ? formatDate(user.lastLoginAt) : 'Never'}</td>
                <td>
                  <div className="row-actions">
                    {editingUserId === user.id ? (
                      <>
                        <button
                          type="button"
                          disabled={rolesMutation.isPending || editRoles.length === 0}
                          onClick={() => rolesMutation.mutate({ userId: user.id, roles: editRoles })}
                        >
                          Save roles
                        </button>
                        <button type="button" onClick={() => setEditingUserId(null)}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="row-icon-btn row-icon-btn-edit"
                          onClick={() => startEditingRoles(user)}
                          aria-label={`Edit roles for ${user.fullName || user.email}`}
                          title="Edit roles"
                        >
                          <PencilIcon />
                        </button>
                        <button
                          type="button"
                          className={`row-icon-btn ${user.status === 'active' ? 'row-icon-btn-reject' : 'row-icon-btn-reactivate'}`}
                          onClick={() => handleSuspendToggle(user)}
                          aria-label={`${user.status === 'active' ? 'Suspend' : 'Restore'} ${user.fullName || user.email}`}
                          title={user.status === 'active' ? 'Suspend' : 'Restore'}
                        >
                          {user.status === 'active' ? <CloseIcon /> : <RepeatIcon />}
                        </button>
                        <button
                          type="button"
                          className="row-icon-btn row-icon-btn-print"
                          onClick={() => handleResetPassword(user)}
                          aria-label={`Reset password for ${user.fullName || user.email}`}
                          title="Reset password"
                        >
                          <UndoIcon />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filteredUsers.length === 0 && (
              <tr>
                <td colSpan={8} className="cell-muted">No users match these filters.</td>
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
