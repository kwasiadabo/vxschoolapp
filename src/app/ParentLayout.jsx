import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../store/AuthContext';
import { SchoolMarkIcon } from '../features/auth/icons';
import { fetchParentIssues } from '../features/parentPortal/api';
import { fetchNotifications } from '../features/notifications/api';
import { fetchAcademicYears, fetchTerms } from '../features/academic/api';
import { ThemeToggle } from './ThemeToggle';
import { SidebarCollapseIcon, getInitials, CalendarIcon } from './AppLayout';
import { PageTransition } from './PageTransition';

export function HomeIcon() {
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

function AnnouncementIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 10v4a1 1 0 0 0 1 1h2l4.5 4V5L6 9H4a1 1 0 0 0-1 1Zm14.5-3a5 5 0 0 1 0 10M15 9.5a2.5 2.5 0 0 1 0 5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
// no admin sidebar of management screens, just Home (a tile launcher), My
// Children (which links out to each child's profile/report card/bills/
// statement/attendance), Announcements, Newsletters, Issues, and Notifications.
//
// Below 768px this renders as three pieces instead of the sidebar: a slim
// top header (brand + theme + logout), the page content, and a fixed
// bottom tab bar — the layout most parents will actually meet, since this
// portal is overwhelmingly opened on a phone. See index.html for the
// installable-as-a-home-screen-app manifest that makes that tab bar the
// first thing a parent sees, no browser chrome around it.
export function ParentLayout() {
  const { user, logout } = useAuth();
  const brandLogo = user?.schoolLogoUrl || null;
  const location = useLocation();

  // Desktop icons-only collapse, persisted the same way as AppLayout's own
  // (separate localStorage key so the two portals remember their own
  // state independently). Irrelevant on mobile, where the sidebar is
  // already hidden below 769px in favor of the top header + tab bar.
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('vx-parent-sidebar-collapsed') === '1');
  useEffect(() => {
    localStorage.setItem('vx-parent-sidebar-collapsed', collapsed ? '1' : '0');
  }, [collapsed]);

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

  // Same isCurrent derivation AppLayout's own topbar and ParentHomePage's
  // greeting already use, so every surface agrees on what "current" means.
  const { data: academicYears = [] } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const currentAcademicYear = academicYears.find((y) => y.isCurrent);
  const { data: terms = [] } = useQuery({
    queryKey: ['terms', currentAcademicYear?.id],
    queryFn: () => fetchTerms(currentAcademicYear.id),
    enabled: !!currentAcademicYear,
  });
  const currentTerm = terms.find((t) => t.isCurrent);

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

      <aside className={`app-sidebar${collapsed ? ' collapsed' : ''}`}>
        <div className="app-brand">
          <span className="app-brand-mark" title={user?.schoolName || 'Parent Portal'}>
            {brandLogo ? <img src={brandLogo} alt={user?.schoolName || 'Parent Portal'} /> : <SchoolMarkIcon />}
          </span>
          <button
            type="button"
            className="app-sidebar-collapse-toggle"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <SidebarCollapseIcon collapsed={collapsed} />
          </button>
        </div>

        <nav className="app-nav">
          <NavLink to="/parent/dashboard" end title={collapsed ? 'Home' : undefined}>
            <HomeIcon />
            <span className="app-nav-label">Home</span>
          </NavLink>
          <NavLink to="/parent/children" title={collapsed ? 'My Children' : undefined}>
            <ChildrenIcon />
            <span className="app-nav-label">My Children</span>
          </NavLink>
          <NavLink to="/parent/announcements" title={collapsed ? 'Announcements' : undefined}>
            <AnnouncementIcon />
            <span className="app-nav-label">Announcements</span>
          </NavLink>
          <NavLink to="/parent/newsletters" title={collapsed ? 'Newsletters' : undefined}>
            <NewsletterIcon />
            <span className="app-nav-label">Newsletters</span>
          </NavLink>
          <NavLink to="/parent/issues" title={collapsed ? 'Issues' : undefined}>
            <IssueIcon />
            <span className="app-nav-label">Issues</span>
            {unreadCount > 0 && <span className="nav-badge">{unreadCount}</span>}
          </NavLink>
          <NavLink to="/parent/notifications" title={collapsed ? 'Notifications' : undefined}>
            <NotificationIcon />
            <span className="app-nav-label">Notifications</span>
            {unreadNotificationCount > 0 && <span className="nav-badge">{unreadNotificationCount}</span>}
          </NavLink>
        </nav>

        <div className="app-sidebar-footer">
          <span className="app-user-email">{user?.email}</span>
          <div className="app-sidebar-footer-row">
            <ThemeToggle />
            <button type="button" onClick={logout} title={collapsed ? 'Log out' : undefined}>
              <LogoutIcon />
              <span className="app-nav-label">Log out</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="app-content-column">
        <header className="app-topbar">
          {(currentTerm || currentAcademicYear) && (
            <span className="app-topbar-period">
              <CalendarIcon />
              {currentTerm && (
                <span className="app-topbar-period-item">
                  <span className="app-topbar-period-label">Term</span>
                  {currentTerm.name}
                </span>
              )}
              {currentAcademicYear && (
                <span className="app-topbar-period-item">
                  <span className="app-topbar-period-label">Academic Year</span>
                  {currentAcademicYear.name}
                </span>
              )}
            </span>
          )}
          <div className="app-topbar-user">
            <span className="app-topbar-avatar">{getInitials(user?.fullName, user?.email)}</span>
            <span className="app-topbar-user-name">{user?.fullName || user?.email}</span>
          </div>
        </header>

        <main className="app-main">
          <div className="parent-main">
            <PageTransition routeKey={location.pathname}>
              <Outlet />
            </PageTransition>
          </div>
        </main>

        <ParentFooter user={user} brandLogo={brandLogo} />
      </div>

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
