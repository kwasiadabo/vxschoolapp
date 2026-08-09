// "HH:MM" 24h zero-padded strings compare correctly with plain string
// comparison — same convention the backend stores these settings in (see
// backend School.attendance{ReportingTime,LatenessCutoffTime,AutoAbsentCutoffTime}).
export function nowHHMM() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

// "HH:MM" 24h -> "h:MM AM/PM", for displaying a plain-string time setting
// alongside a native <input type="time"> — those always store/emit 24h
// regardless of the browser's own display locale, so there's no other way
// to guarantee an explicit AM/PM indicator is shown next to one.
export function formatHHMMTo12Hour(hhmm) {
  if (!hhmm) return '';
  const [hourStr, minuteStr] = hhmm.split(':');
  const hour24 = Number(hourStr);
  if (Number.isNaN(hour24)) return '';
  const period = hour24 < 12 ? 'AM' : 'PM';
  const hour12 = hour24 % 12 || 12;
  return `${hour12}:${minuteStr} ${period}`;
}

// Present up to the lateness cutoff, Late up to the auto-absent cutoff,
// Absent after that — used to auto-suggest a status for a not-yet-marked
// student when the register is opened for today; the teacher can always
// override by hand.
export function getSuggestedStatus(currentHHMM, { latenessCutoffTime, autoAbsentCutoffTime }) {
  if (currentHHMM <= latenessCutoffTime) return 'PRESENT';
  if (currentHHMM <= autoAbsentCutoffTime) return 'LATE';
  return 'ABSENT';
}
