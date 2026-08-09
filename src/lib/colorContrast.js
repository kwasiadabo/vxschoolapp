const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(value) {
  return HEX_COLOR_PATTERN.test(value || '');
}

function hexToRgb(hex) {
  const int = parseInt(hex.slice(1), 16);
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}

function relativeLuminance([r, g, b]) {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function contrastRatio(lumA, lumB) {
  const [lighter, darker] = lumA > lumB ? [lumA, lumB] : [lumB, lumA];
  return (lighter + 0.05) / (darker + 0.05);
}

// Picks black or white text/icon color for a readable result against an
// arbitrary school-chosen background — computed via WCAG relative luminance
// (whichever of black/white yields the higher contrast ratio against the
// given color), not a fixed brightness guess, so it holds up across the
// full range of colors a school might pick, not just "obviously light/dark" ones.
export function getOnColor(hex, { dark = '#0f172a', light = '#ffffff' } = {}) {
  if (!isValidHexColor(hex)) return dark;
  const bgLum = relativeLuminance(hexToRgb(hex));
  const whiteContrast = contrastRatio(bgLum, 1);
  const blackContrast = contrastRatio(bgLum, 0);
  return whiteContrast >= blackContrast ? light : dark;
}

export function hexToRgbArray(hex, fallback = [14, 111, 112]) {
  return isValidHexColor(hex) ? hexToRgb(hex) : fallback;
}

// Blends a color toward white (percent > 0) or black (percent < 0) by the
// given amount — the PDF export's equivalent of the on-screen card's CSS
// color-mix() gradient stops, since jsPDF has no color-mix of its own.
export function shadeColor(hex, percent) {
  if (!isValidHexColor(hex)) return hex;
  const [r, g, b] = hexToRgb(hex);
  const target = percent < 0 ? 0 : 255;
  const amount = Math.min(Math.abs(percent), 100) / 100;
  const blend = (c) => Math.round(c + (target - c) * amount);
  return `#${[blend(r), blend(g), blend(b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}
