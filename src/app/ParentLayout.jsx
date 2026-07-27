import { NavLink, Outlet } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../store/AuthContext';
import { apiBaseURL } from '../lib/apiClient';
import { SchoolMarkIcon } from '../features/auth/icons';
import { fetchParentIssues } from '../features/parentPortal/api';
import { fetchNotifications } from '../features/notifications/api';
import { ThemeToggle } from './ThemeToggle';

function HomeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 11.5 12 4l8 7.5M6 9.5V19a1 1 0 0 0 1 1h3.5v-5a1.5 1.5 0 0 1 1.5-1.5v0a1.5 1.5 0 0 1 1.5 1.5v5H17a1 1 0 0 0 1-1V9.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChildrenIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="17" cy="9.5" r="2.25" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M3.5 20v-1.5A4.5 4.5 0 0 1 8 14h2a4.5 4.5 0 0 1 4.5 4.5V20M15 20v-1a3.75 3.75 0 0 1 3.5-3.74"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function NotificationIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 9.5a6 6 0 0 1 12 0c0 4 1.5 5.5 2 6.5H4c.5-1 2-2.5 2-6.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M10 19a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function NewsletterIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 5.5A1.5 1.5 0 0 1 5.5 4H15a1.5 1.5 0 0 1 1.5 1.5V18a1.5 1.5 0 0 0 1.5 1.5H7a3 3 0 0 1-3-3Zm12.5-1.5H18a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5M7.5 8h6M7.5 11.5h6M7.5 15h3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IssueIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3 2 20h20L12 3Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 10v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="17" r="0.9" fill="currentColor" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="9.5" r="2.25" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 4h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="m4.5 7 7.5 6 7.5-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ParentFooter({ user, brandLogo }) {
  const details = [
    user?.schoolAddress && { icon: <PinIcon />, text: user.schoolAddress },
    user?.schoolPhone && { icon: <PhoneIcon />, text: user.schoolPhone },
    user?.schoolEmail && { icon: <MailIcon />, text: user.schoolEmail },
  ].filter(Boolean);

  return (
    <footer className="parent-footer">
      <span className="parent-footer-mark">
        {brandLogo ? <img src={brandLogo} alt="" /> : <SchoolMarkIcon />}
      </span>
      <span className="parent-footer-name">{user?.schoolName || 'Parent Portal'}</span>
      {details.length > 0 && (
        <div className="parent-footer-details">
          {details.map((d, i) => (
            <span className="parent-footer-detail" key={i}>
              {d.icon}
              {d.text}
            </span>
          ))}
        </div>
      )}
    </footer>
  );
}

// A simpler shell than AppLayout — parents aren't school staff, so there's
// no admin sidebar of management screens, just Home (announcements),
// My Children, and Issues, which links out to each child's profile/report
// card/bills/statement/attendance and to the parent's raised issues.
//
// Below 768px this renders as three pieces instead of the sidebar: a slim
// top header (brand + theme + logout), the page content, and a fixed
// bottom tab bar — the layout most parents will actually meet, since this
// portal is overwhelmingly opened on a phone. See index.html for the
// installable-as-a-home-screen-app manifest that makes that tab bar the
// first thing a parent sees, no browser chrome around it.
export function ParentLayout() {
  const { user, logout } = useAuth();
  const brandLogo = user?.schoolLogoUrl ? `${apiBaseURL}${user.schoolLogoUrl}` : null;

  const { data: issues = [] } = useQuery({
    queryKey: ['parent-issues'],
    queryFn: fetchParentIssues,
    refetchInterval: 60000,
  });
  const unreadCount = issues.filter((issue) => issue.hasUnreadReply).length;

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
    refetchInterval: 60000,
  });
  const unreadNotificationCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="app-shell parent-shell">
      <header className="parent-mobile-header">
        <div className="app-brand">
          <span className="app-brand-mark">
            {brandLogo ? <img src={brandLogo} alt="" /> : <SchoolMarkIcon />}
          </span>
          <span className="app-brand-name">{user?.schoolName || 'Parent Portal'}</span>
        </div>
        <div className="parent-mobile-header-actions">
          <ThemeToggle />
          <button type="button" className="parent-mobile-header-logout" onClick={logout} aria-label="Log out">
            <LogoutIcon />
          </button>
        </div>
      </header>

      <aside className="app-sidebar">
        <div className="app-brand">
          <span className="app-brand-mark">
            {brandLogo ? <img src={brandLogo} alt="" /> : <SchoolMarkIcon />}
          </span>
          <span className="app-brand-name">{user?.schoolName || 'Parent Portal'}</span>
        </div>

        <nav className="app-nav">
          <NavLink to="/parent/dashboard" end>
            <HomeIcon />
            Home
          </NavLink>
          <NavLink to="/parent/children">
            <ChildrenIcon />
            My Children
          </NavLink>
          <NavLink to="/parent/newsletters">
            <NewsletterIcon />
            Newsletters
          </NavLink>
          <NavLink to="/parent/issues">
            <IssueIcon />
            Issues
            {unreadCount > 0 && <span className="nav-badge">{unreadCount}</span>}
          </NavLink>
          <NavLink to="/parent/notifications">
            <NotificationIcon />
            Notifications
            {unreadNotificationCount > 0 && <span className="nav-badge">{unreadNotificationCount}</span>}
          </NavLink>
        </nav>

        <div className="app-sidebar-footer">
          <span className="app-user-email">{user?.email}</span>
          <div className="app-sidebar-footer-row">
            <ThemeToggle />
            <button type="button" onClick={logout}>
              <LogoutIcon />
              Log out
            </button>
          </div>
        </div>
      </aside>

      <main className="app-main">
        <div className="parent-main">
          <Outlet />
          <ParentFooter user={user} brandLogo={brandLogo} />
        </div>
      </main>

      <nav className="parent-tabbar">
        <NavLink to="/parent/dashboard" end className="parent-tabbar-item">
          <HomeIcon />
          <span>Home</span>
        </NavLink>
        <NavLink to="/parent/children" className="parent-tabbar-item">
          <ChildrenIcon />
          <span>Children</span>
        </NavLink>
        <NavLink to="/parent/issues" className="parent-tabbar-item">
          <span className="parent-tabbar-icon-wrap">
            <IssueIcon />
            {unreadCount > 0 && <span className="nav-badge parent-tabbar-badge">{unreadCount}</span>}
          </span>
          <span>Issues</span>
        </NavLink>
        <NavLink to="/parent/notifications" className="parent-tabbar-item">
          <span className="parent-tabbar-icon-wrap">
            <NotificationIcon />
            {unreadNotificationCount > 0 && <span className="nav-badge parent-tabbar-badge">{unreadNotificationCount}</span>}
          </span>
          <span>Alerts</span>
        </NavLink>
      </nav>
    </div>
  );
}
