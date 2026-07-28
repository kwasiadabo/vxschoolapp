import { Navigate } from 'react-router-dom';
import { useAuth, resolveHomePath } from '../store/AuthContext';

// Catch-all for any path that doesn't match a route — e.g. a stale bookmark
// or a typo. Signed-in users go to their own home page rather than being
// bounced to /login just because the URL was wrong.
export function NotFoundRedirect() {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={resolveHomePath(user)} replace />;
}
