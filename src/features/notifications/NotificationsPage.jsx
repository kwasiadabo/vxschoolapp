import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { fetchNotifications, markNotificationRead, markAllNotificationsRead } from './api';
import { formatDateTime } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { NotificationIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

// Mounted at both /admin/notifications and /parent/notifications — the API
// is already self-scoped by the caller's JWT, so one component serves both
// portals identically; each notification's own linkUrl (set server-side by
// whichever trigger created it) already points at the right one.
export function NotificationsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: notifications = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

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

  const handleOpen = (notification) => {
    if (!notification.isRead) readMutation.mutate(notification.id);
    if (notification.linkUrl) navigate(notification.linkUrl);
  };

  return (
    <div>
      <div className="dashboard-hero">
        <div className="dashboard-hero-icon" aria-hidden="true">
          <NotificationIcon />
        </div>
        <div className="dashboard-hero-body">
          <h2>Notifications</h2>
          <p className="dashboard-subhead">
            {unreadCount > 0 ? `${unreadCount} unread` : "You're all caught up."} These are your own in-app alerts —
            register reminders, and anything else the system flags for your role — separate from the SMS/email sent to
            parents. Opening one marks it read.
          </p>
        </div>
        <div className="dashboard-hero-actions">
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
      ) : (
        <div className="notification-list">
          {notifications.map((n) => (
            <button
              type="button"
              key={n.id}
              className={`notification-row${n.isRead ? '' : ' notification-row-unread'}`}
              onClick={() => handleOpen(n)}
            >
              <span className="notification-row-dot" aria-hidden="true" />
              <span className="notification-row-main">
                <span className="notification-row-title">{n.title}</span>
                {n.body && <span className="notification-row-body">{n.body}</span>}
              </span>
              <span className="notification-row-date">{formatDateTime(n.createdAt)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
