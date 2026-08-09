import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchNotifications, markNotificationRead, markAllNotificationsRead } from './api';
import { formatDateTime } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { useMemo, useState } from 'react';
import { ChevronIcon, NotificationIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

// Mounted at both /admin/notifications and /parent/notifications — the API
// is already self-scoped by the caller's JWT, so one component serves both
// portals identically; each notification's own linkUrl (set server-side by
// whichever trigger created it) already points at the right one.
export function NotificationsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: notifications = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  // Most-recent-first regardless of what order the API happens to return —
  // also gives us the single "most recent unread" notification to highlight
  // (the newest thing the user hasn't seen yet), distinct from every other
  // unread one further down the list.
  const sortedNotifications = useMemo(
    () => [...notifications].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [notifications],
  );
  const mostRecentUnreadId = sortedNotifications.find((n) => !n.isRead)?.id ?? null;
  const visibleNotifications = unreadOnly
    ? sortedNotifications.filter((n) => !n.isRead)
    : sortedNotifications;

  const readMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: (updated) => {
      queryClient.setQueryData(['notifications'], (prev) => (prev
        ? prev.map((n) => (n.id === updated.id ? updated : n))
        : prev));
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to mark as read.')),
  });

  const readAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      queryClient.setQueryData(['notifications'], (prev) => (prev
        ? prev.map((n) => ({ ...n, isRead: true }))
        : prev));
      toast.success('All notifications marked as read.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to mark all as read.')),
  });

  // Click just expands/collapses that one card's full content in place —
  // it no longer navigates away, so browsing the list doesn't keep bouncing
  // the user to other pages. Opening (expanding, not collapsing) still marks
  // it read; jumping to whatever the notification is about is now a
  // separate, explicit link inside the expanded content.
  const toggleExpanded = (notification) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(notification.id)) next.delete(notification.id);
      else next.add(notification.id);
      return next;
    });
    if (!expandedIds.has(notification.id) && !notification.isRead) {
      readMutation.mutate(notification.id);
    }
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><NotificationIcon /></span>
        <div className="page-header-text">
          <h2>Notifications</h2>
          <p className="page-subhead">
            {unreadCount > 0 ? `${unreadCount} unread` : "You're all caught up."} These are your own in-app alerts —
            register reminders, and anything else the system flags for your role — separate from the SMS/email sent to
            parents. Opening one marks it read.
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

      <div className="table-toolbar">
        <div className="notification-legend">
          <span className="notification-legend-item">
            <span className="notification-legend-swatch notification-legend-swatch-newest" aria-hidden="true" />
            Newest unread
          </span>
          <span className="notification-legend-item">
            <span className="notification-legend-swatch notification-legend-swatch-unread" aria-hidden="true" />
            Unread
          </span>
          <span className="notification-legend-item">
            <span className="notification-legend-swatch notification-legend-swatch-read" aria-hidden="true" />
            Read
          </span>
        </div>
        <div className="table-toolbar-actions">
          <button type="button" onClick={() => setUnreadOnly((v) => !v)}>
            {unreadOnly ? 'Show all' : 'Show unread only'}
          </button>
          <button
            type="button"
            onClick={() => readAllMutation.mutate()}
            disabled={readAllMutation.isPending || unreadCount === 0}
          >
            Mark all read
          </button>
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : notifications.length === 0 ? (
        <p className="cell-muted">No notifications yet.</p>
      ) : visibleNotifications.length === 0 ? (
        <p className="cell-muted">No unread notifications.</p>
      ) : (
        <div className="notification-list">
          {visibleNotifications.map((n) => {
            const isExpanded = expandedIds.has(n.id);
            return (
              <div
                key={n.id}
                className={[
                  'notification-row',
                  !n.isRead && 'notification-row-unread',
                  n.id === mostRecentUnreadId && 'notification-row-newest-unread',
                  n.isRead && 'notification-row-read',
                ].filter(Boolean).join(' ')}
              >
                <button
                  type="button"
                  className="notification-row-toggle"
                  onClick={() => toggleExpanded(n)}
                  aria-expanded={isExpanded}
                >
                  <span className="notification-row-dot" aria-hidden="true" />
                  <span className="notification-row-main">
                    <span className="notification-row-title">{n.title}</span>
                    {n.body && !isExpanded && <span className="notification-row-body">{n.body}</span>}
                  </span>
                  <span className="notification-row-date">{formatDateTime(n.createdAt)}</span>
                </button>
                {isExpanded && (
                  <div className="notification-row-detail">
                    {n.body && <p className="notification-row-detail-body">{n.body}</p>}
                    {n.linkUrl && (
                      <Link to={n.linkUrl} className="notification-row-detail-link">
                        Open →
                      </Link>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
