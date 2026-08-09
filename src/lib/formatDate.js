export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function ordinal(day) {
  if (day >= 11 && day <= 13) return `${day}th`;
  switch (day % 10) {
    case 1: return `${day}st`;
    case 2: return `${day}nd`;
    case 3: return `${day}rd`;
    default: return `${day}th`;
  }
}

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Parses a date-ish value (Date, ISO datetime string, DATEONLY string) as a
// local calendar date, not UTC — passing a DATEONLY string (e.g. from a
// Sequelize DATEONLY column) through `new Date(...)` directly can roll the
// day back by one for timezones behind UTC. Returns null if unparseable.
function parseLocalDate(value) {
  if (!value) return null;

  let date;
  if (typeof value === 'string' && DATE_ONLY_PATTERN.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    date = new Date(year, month - 1, day);
  } else {
    date = new Date(value);
  }

  return Number.isNaN(date.getTime()) ? null : date;
}

// Formats any date-ish value as "2nd Jan 2026".
export function formatDate(value) {
  const date = parseLocalDate(value);
  if (!date) return '';
  return `${ordinal(date.getDate())} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

// Same as formatDate, but with a "—" fallback for a falsy/invalid value —
// for contexts (report/receipt tables) where a blank cell reads as broken
// but a dash reads as "not applicable".
export function formatDateOrDash(value) {
  return formatDate(value) || '—';
}

// "2nd Jan 2026 at 3:45 PM" — for timestamps where the time of day matters
// (message threads, "Generated at" report/receipt footers), as opposed to
// formatDate's date-only rendering.
export function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `${formatDate(value)} at ${time}`;
}

// Age as of today, broken into whole years/months/days, from a DATEONLY or
// ISO date-of-birth value — e.g. { years: 10, months: 4, days: 12 }.
export function calculateAge(value) {
  const dob = parseLocalDate(value);
  if (!dob) return null;

  const today = new Date();
  let years = today.getFullYear() - dob.getFullYear();
  let months = today.getMonth() - dob.getMonth();
  let days = today.getDate() - dob.getDate();

  if (days < 0) {
    months -= 1;
    // Day count of the month before `today`'s — i.e. how many days "back"
    // borrowing one month from `months` actually gives us.
    days += new Date(today.getFullYear(), today.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return { years, months, days };
}

// "10 years, 4 months, 12 days" from a { years, months, days } breakdown —
// zero-value units are omitted, e.g. a one-week-old baby reads as "6 days".
export function formatAge(breakdown) {
  if (!breakdown) return '';
  const { years, months, days } = breakdown;
  const parts = [];
  if (years > 0) parts.push(`${years} year${years === 1 ? '' : 's'}`);
  if (months > 0) parts.push(`${months} month${months === 1 ? '' : 's'}`);
  if (days > 0 || parts.length === 0) parts.push(`${days} day${days === 1 ? '' : 's'}`);
  return parts.join(', ');
}

// Next occurrence (this year or next) of a DATEONLY/ISO date-of-birth's
// month+day, plus how many days away it is. Today counts as "0 days away",
// not a full year out.
export function getNextBirthday(value) {
  const dob = parseLocalDate(value);
  if (!dob) return null;

  const today = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
  let next = new Date(today.getFullYear(), dob.getMonth(), dob.getDate());
  if (next < today) next = new Date(today.getFullYear() + 1, dob.getMonth(), dob.getDate());

  const daysUntil = Math.round((next - today) / (1000 * 60 * 60 * 24));
  return { date: next, daysUntil };
}

// "July 2026" (default) or, with `short`, "Jul 26" — for calendar/chart
// headers that only need month + year, not a specific day.
export function formatMonthYear(value, { short = false } = {}) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  if (short) return `${MONTHS[date.getMonth()]} ${String(date.getFullYear()).slice(-2)}`;
  return `${FULL_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}
