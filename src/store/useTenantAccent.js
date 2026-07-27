import { useEffect } from 'react';
import { useAuth } from './AuthContext';
import { useTheme } from './ThemeContext';
import { apiBaseURL } from '../lib/apiClient';
import { extractDominantHue, applyTenantAccent } from '../lib/tenantAccentColor';

// Mounted once in AppLayout — re-derives the accent color whenever the
// logged-in school's logo or the light/dark theme changes (the hue stays
// the same across themes, but the lightness band it's rendered at differs).
export function useTenantAccent() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const logoUrl = user?.schoolLogoUrl;

  useEffect(() => {
    let cancelled = false;
    if (!logoUrl) {
      applyTenantAccent(null, theme);
      return undefined;
    }

    extractDominantHue(`${apiBaseURL}${logoUrl}`).then((hue) => {
      if (!cancelled) applyTenantAccent(hue, theme);
    });

    return () => { cancelled = true; };
  }, [logoUrl, theme]);
}
