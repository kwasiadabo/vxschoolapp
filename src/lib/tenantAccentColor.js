// Applies a per-school accent hue to a tenant's own public site (see
// TenantSitePage.jsx) — that page is each school's own branded storefront,
// so it's expected to look different site to site. The signed-in admin
// app deliberately does NOT use this anymore: it used to also derive
// --accent from the school's uploaded logo (via a since-removed
// extractDominantHue), but that meant every button/link/focus-ring across
// the whole product shifted to whatever hue a school's logo happened to
// be, which fought with the app's own fixed dark-teal/emerald brand
// (index.css's --sidebar-*/--accent tokens). Buttons in the admin app now
// always read the fixed brand color; only the public tenant site varies.

function hsl(h, s, l) {
  return `hsl(${Math.round(h)}deg ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
}

// Same lightness bands the default palette already uses per theme (light:
// #2563eb ≈ 53% L; dark: #5b9dff ≈ 68% L) — only the hue changes.
const BANDS = {
  light: {
    saturation: 0.72, accent: 0.5, hover: 0.42, secondary: 0.58,
  },
  dark: {
    saturation: 0.65, accent: 0.68, hover: 0.76, secondary: 0.62,
  },
};

export function applyTenantAccent(hue, theme) {
  const root = document.documentElement.style;
  if (hue === null || hue === undefined) {
    root.removeProperty('--accent');
    root.removeProperty('--accent-hover');
    root.removeProperty('--accent-secondary');
    root.removeProperty('--ring');
    return;
  }

  const band = BANDS[theme] || BANDS.light;
  root.setProperty('--accent', hsl(hue, band.saturation, band.accent));
  root.setProperty('--accent-hover', hsl(hue, band.saturation, band.hover));
  root.setProperty('--accent-secondary', hsl(hue, band.saturation, band.secondary));
  root.setProperty('--ring', hsl(hue, band.saturation, band.accent));
}
