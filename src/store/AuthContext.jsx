import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { setTokens, loadTokens, setOnAuthExpired } from '../lib/apiClient';

const AuthContext = createContext(null);

function loadStoredUser() {
  const raw = localStorage.getItem('vx_user');
  return raw ? JSON.parse(raw) : null;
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
    login,
    logout,
    updateUser,
  }), [user]);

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
