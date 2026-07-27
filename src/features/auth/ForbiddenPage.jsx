import { Link } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import { ThemeToggle } from '../../app/ThemeToggle';

function LockIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="10.5" width="14" height="9.5" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M8 10.5V7.5a4 4 0 0 1 8 0v3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="15" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function ForbiddenPage() {
  const { isAuthenticated, isPlatform, logout } = useAuth();
  const homePath = isPlatform ? '/platform/schools' : '/admin/dashboard';

  return (
    <div className="auth-page">
      <ThemeToggle fixed />
      <div className="auth-card">
        <div className="auth-card-header">
          <span className="auth-crest auth-crest-warning">
            <LockIcon />
          </span>
          <h1>You don't have access to this page</h1>
          <p>
            Your account doesn't have permission to view this page. If you think this is a
            mistake, contact your school&apos;s System Admin.
          </p>
        </div>

        {isAuthenticated && (
          <>
            <Link to={homePath} className="auth-submit">
              Back to dashboard
            </Link>
            <button type="button" className="auth-back-link auth-forbidden-signout" onClick={logout}>
              Sign out
            </button>
          </>
        )}
      </div>
    </div>
  );
}
