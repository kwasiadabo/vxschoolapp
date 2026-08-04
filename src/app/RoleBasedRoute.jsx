import { Navigate } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';

// Gates a route either by moduleKey (checked against the live User Access
// matrix via useAuth().hasModuleAccess — this is what lets a school-defined
// custom role, or a built-in role whose access was changed in the matrix,
// actually reach the page) or by a fixed roles array (the old mechanism,
// kept for the handful of pages outside the module-permission system:
// Dashboard/My Payslips/Notifications, Platform/SUPER_ADMIN, Parent portal,
// and item-catalog-style admin-only setup screens — see App.jsx).
export function RoleBasedRoute({
  roles, moduleKey, minLevel = 'VIEW', children,
}) {
  const {
    isAuthenticated, hasRole, hasModuleAccess, permissionsLoading,
  } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (moduleKey) {
    // Still resolving this user's effective levels (first load after
    // login/refresh) — render nothing rather than bounce to /403 on a
    // request that just hasn't come back yet.
    if (permissionsLoading) return null;
    if (!hasModuleAccess(moduleKey, minLevel)) return <Navigate to="/403" replace />;
    return children;
  }

  if (roles && roles.length > 0 && !hasRole(...roles)) {
    return <Navigate to="/403" replace />;
  }
  return children;
}
