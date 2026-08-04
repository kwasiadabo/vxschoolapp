import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchChildren, fetchParentIssues } from './api';
import { fetchNotifications } from '../notifications/api';
import { fetchAcademicYears, fetchTerms } from '../academic/api';
import { useAuth } from '../../store/AuthContext';
import { formatDate } from '../../lib/formatDate';
import { UsersIcon, AnnouncementIcon, NewsletterIcon, IssueIcon, NotificationIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

function timeGreeting() {
  const hour = new Date().getHours();
  if (hour < 5) return 'Still up';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function ArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DeviceIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="6" y="2.5" width="12" height="19" rx="2.2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M10.5 18.2h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M9 8.5l2.2 2.2L15 6.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ParentHomePage() {
  const { user } = useAuth();

  // Live clock next to the greeting, ticking every second.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const { data: children = EMPTY_ARRAY } = useQuery({ queryKey: ['parent-children'], queryFn: fetchChildren });

  const { data: issues = EMPTY_ARRAY } = useQuery({ queryKey: ['parent-issues'], queryFn: fetchParentIssues });
  const unreadIssueCount = issues.filter((issue) => issue.hasUnreadReply).length;

  const { data: notifications = EMPTY_ARRAY } = useQuery({ queryKey: ['notifications'], queryFn: fetchNotifications });
  const unreadNotificationCount = notifications.filter((n) => !n.isRead).length;

  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const currentYear = academicYears.find((y) => y.isCurrent);
  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', currentYear?.id],
    queryFn: () => fetchTerms(currentYear.id),
    enabled: !!currentYear,
  });
  const currentTerm = terms.find((t) => t.isCurrent);

  const totalUnread = unreadIssueCount + unreadNotificationCount;
  const statusLine = totalUnread > 0
    ? `You have ${totalUnread} update${totalUnread === 1 ? '' : 's'} waiting for you below.`
    : `You're all caught up at ${user?.schoolName || 'your school'}.`;

  const tiles = [
    {
      to: '/parent/children',
      accent: 'red',
      icon: <UsersIcon />,
      label: 'My Children',
      description: 'Profiles, report cards, bills, and attendance for each child.',
      badge: children.length,
    },
    {
      to: '/parent/announcements',
      accent: 'teal',
      icon: <AnnouncementIcon />,
      label: 'Announcements',
      description: 'Notices and updates posted by your school.',
    },
    {
      to: '/parent/newsletters',
      accent: 'blue',
      icon: <NewsletterIcon />,
      label: 'Newsletters',
      description: 'Newsletters published by your school, newest first.',
    },
    {
      to: '/parent/issues',
      accent: 'orange',
      icon: <IssueIcon />,
      label: 'Issues',
      description: 'Raise a concern or follow up on a reply from the school.',
      badge: unreadIssueCount,
    },
    {
      to: '/parent/notifications',
      accent: 'slate',
      icon: <NotificationIcon />,
      label: 'Notifications',
      description: 'Your own in-app alerts and reminders.',
      badge: unreadNotificationCount,
    },
  ];

  return (
    <div>
      <div className="parent-dashboard-greeting">
        <span className="avatar parent-dashboard-avatar" aria-hidden="true">
          {(user?.fullName || '?').charAt(0)}
        </span>
        <div>
          <h2 className="parent-dashboard-greeting-title">
            {timeGreeting()}{user?.fullName ? `, ${user.fullName}` : ''}
          </h2>
          <p className="parent-dashboard-greeting-subtitle">{statusLine}</p>
          {(currentYear || currentTerm) && (
            <div className="parent-hero-term">
              {currentTerm && <span className="chip chip-blue">{currentTerm.name}</span>}
              {currentYear && <span className="chip chip-violet">{currentYear.name}</span>}
            </div>
          )}
        </div>

        <div className="parent-dashboard-clock">
          <span className="parent-dashboard-clock-date">{formatDate(now)}</span>
          <span className="parent-dashboard-clock-time">
            {now.toLocaleTimeString([], {
              hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
            })}
          </span>
        </div>
      </div>

      <div className="parent-portal-banner">
        <span className="parent-portal-banner-icon" aria-hidden="true">
          <DeviceIcon />
        </span>
        <div>
          <h3 className="parent-portal-banner-title">Everything about your child, updated the moment it happens</h3>
          <p className="parent-portal-banner-body">
            No more waiting for a printed report card, bill, or notice to come home in a school bag. Your Parent
            Portal is updated the moment your school publishes something — open My Children for report cards,
            bills, and attendance, Announcements and Newsletters for school updates, and Notifications for
            reminders, any time, from any device.
          </p>
        </div>
      </div>

      <div className="portal-tile-grid">
        {tiles.map((tile) => (
          <Link key={tile.to} to={tile.to} className={`portal-tile portal-tile-${tile.accent}`}>
            {!!tile.badge && <span className="portal-tile-badge">{tile.badge}</span>}
            <span className="portal-tile-icon" aria-hidden="true">{tile.icon}</span>
            <span className="portal-tile-label">{tile.label}</span>
            <p className="portal-tile-desc">{tile.description}</p>
            <span className="portal-tile-view">
              View
              <ArrowIcon />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
