// Derives an accent color from a school's uploaded logo, so the app's one
// accent color (buttons, links, focus rings — see index.css's --accent/
// --accent-hover/--accent-secondary/--ring) leans toward each tenant's own
// branding instead of always being the same default blue. Deliberately
// narrow in scope: only the hue comes from the logo — saturation and
// lightness are clamped to the same ranges the default palette already
// uses per theme, so contrast behavior (white button text, text-on-background
// links) never gets worse than what the app ships with today.

const MIN_SATURATION = 0.22; // below this a pixel reads as "gray", not a brand color
const MAX_LIGHTNESS = 0.92; // near-white backgrounds inside the logo
const MIN_LIGHTNESS = 0.08; // near-black ink/outlines
const HUE_BUCKETS = 24; // 15° each

function rgbToHsl(r, g, b) {
  const rN = r / 255;
  const gN = g / 255;
  const bN = b / 255;
  const max = Math.max(rN, gN, bN);
  const min = Math.min(rN, gN, bN);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rN) h = ((gN - bN) / d + (gN < bN ? 6 : 0)) * 60;
  else if (max === gN) h = ((bN - rN) / d + 2) * 60;
  else h = ((rN - gN) / d + 4) * 60;
  return { h, s, l };
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

// Downsamples to a small canvas and buckets pixels by hue (weighted by
// saturation, so a small vivid logomark outvotes a large pale background)
// — returns the dominant hue in degrees, or null if the logo has no real
// color (grayscale/monochrome logos, load failures, etc.).
export async function extractDominantHue(imageUrl) {
  try {
    const img = await loadImage(imageUrl);
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    const buckets = new Array(HUE_BUCKETS).fill(0);
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      if (alpha < 200) continue; // transparent pixel, not part of the mark
      const { h, s, l } = rgbToHsl(data[i], data[i + 1], data[i + 2]);
      if (s < MIN_SATURATION || l > MAX_LIGHTNESS || l < MIN_LIGHTNESS) continue;
      const bucket = Math.floor(h / (360 / HUE_BUCKETS)) % HUE_BUCKETS;
      buckets[bucket] += s;
    }

    const totalWeight = buckets.reduce((sum, w) => sum + w, 0);
    if (totalWeight === 0) return null;

    const bestBucket = buckets.indexOf(Math.max(...buckets));
    return (bestBucket + 0.5) * (360 / HUE_BUCKETS);
  } catch {
    return null; // CORS failure, 404, unreadable image — fall back silently
  }
}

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
