import { Navigate } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';

// A user created by an admin (or whose password was reset) must set their
// own password before reaching any other admin route.
export function RequirePasswordChange({ children }) {
  const { user } = useAuth();

  if (user?.forcePasswordChange) {
    return <Navigate to="/change-password" replace />;
  }
  return children;
}
