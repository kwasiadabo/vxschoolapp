// Falls back to the app's own fixed brand colors when a school hasn't
// chosen their own yet — same values every template's screen/PDF renderer
// uses, so an unbranded card still looks intentional rather than colorless.
export const DEFAULT_BRAND_COLOR = '#0e6f70';
export const DEFAULT_BRAND_COLOR_SECONDARY = '#2563eb';

export function classLabel(assignment) {
  if (!assignment?.Class) return '—';
  return assignment.Class.Level ? `${assignment.Class.name} (${assignment.Class.Level.name})` : assignment.Class.name;
}
