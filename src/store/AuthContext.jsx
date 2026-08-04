import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient, setTokens, loadTokens, setOnAuthExpired } from '../lib/apiClient';
import { LEVEL_RANK } from '../lib/permissions';

const AuthContext = createContext(null);

function loadStoredUser() {
  const raw = localStorage.getItem('vx_user');
  return raw ? JSON.parse(raw) : null;
}

// The current user's own effective access, module by module — backs
// hasModuleAccess() below. Separate from the SCHOOL_ADMIN-only User Access
// matrix (features/users/api.js#fetchRolePermissions): every authenticated
// tenant user can see their own resolved levels, not just admins.
async function fetchMyPermissions() {
  const { data } = await apiClient.get('/api/v1/my-permissions');
  return data;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadStoredUser);

  useEffect(() => {
    loadTokens();
    setOnAuthExpired(() => {
      setUser(null);
      localStorage.removeItem('vx_user');
    });
  }, []);

  // Only school-scoped users (not the platform SUPER_ADMIN, whose token
  // carries no schoolId) have a permission grid to fetch.
  const { data: myPermissions, isLoading: permissionsLoading } = useQuery({
    queryKey: ['my-permissions', user?.id],
    queryFn: fetchMyPermissions,
    enabled: !!user && !!user.schoolId,
  });

  const login = (authResult) => {
    setTokens(authResult);
    localStorage.setItem('vx_user', JSON.stringify(authResult.user));
    setUser(authResult.user);
  };

  const logout = () => {
    setTokens(null);
    localStorage.removeItem('vx_user');
    setUser(null);
  };

  // Patches fields on the stored user (e.g. schoolStatus after a billing
  // action) without requiring a re-login.
  const updateUser = (patch) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      localStorage.setItem('vx_user', JSON.stringify(next));
      return next;
    });
  };

  const value = useMemo(() => ({
    user,
    isAuthenticated: !!user,
    isPlatform: !!user && !user.schoolId,
    hasRole: (...roles) => !!user && user.roles.some((r) => roles.includes(r)),
    // SCHOOL_ADMIN always has full access, never stored in role_permissions
    // (see backend/src/config/permissions.js) — same bypass the backend's
    // requirePermission middleware applies, so a school can never lock its
    // own admins out of a page the matrix would otherwise gate.
    hasModuleAccess: (moduleKey, minLevel = 'VIEW') => {
      if (!user) return false;
      if (user.roles.includes('SCHOOL_ADMIN')) return true;
      const level = myPermissions?.[moduleKey] || 'NONE';
      return LEVEL_RANK[level] >= LEVEL_RANK[minLevel];
    },
    permissionsLoading,
    login,
    logout,
    updateUser,
  }), [user, myPermissions, permissionsLoading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

// Where a signed-in user belongs by default — same branching LoginPage uses
// right after a successful login, reused here for redirecting away from
// unmatched routes instead of duplicating it.
export function resolveHomePath(user) {
  if (!user) return '/login';
  if (!user.schoolId) return '/platform/schools';
  if (user.roles?.includes('PARENT')) return '/parent/dashboard';
  if (user.roles?.includes('DRIVER')) return '/driver/my-bus';
  if (user.schoolStatus === 'pending') return '/billing/choose-plan';
  return '/admin/dashboard';
}
