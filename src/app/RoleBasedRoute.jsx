import { Navigate } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';

// Gates a route by role, mirroring the backend's requireRole middleware
// (§3 / §5 of the plan) so the UI itself is role-shaped, not just the API.
export function RoleBasedRoute({ roles, children }) {
  const { isAuthenticated, hasRole } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (roles && roles.length > 0 && !hasRole(...roles)) {
    return <Navigate to="/403" replace />;
  }
  return children;
}
