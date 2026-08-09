import { useEffect, useMemo, useRef, useState } from 'react';
import { MONTHS, FULL_MONTHS, ordinal } from '../lib/formatDate';

const WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toISO(year, month, day) {
  return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

// Parses a 'YYYY-MM-DD' value (the same shape a native `<input type="date">`
// reads/writes) as a local calendar date, not UTC.
function parseISO(value) {
  const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, y, m, d] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  return Number.isNaN(date.getTime()) ? null : date;
}

// "4th Jan 2024" — matches the app's shared formatDate() style so the typed
// field reads the same as every other date shown elsewhere.
function formatDisplay(value) {
  const date = parseISO(value);
  if (!date) return '';
  return `${ordinal(date.getDate())} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function findMonthIndex(token) {
  const t = token.toLowerCase();
  const short = MONTHS.findIndex((m) => m.toLowerCase() === t);
  if (short !== -1) return short;
  if (t.length < 3) return -1;
  return FULL_MONTHS.findIndex((m) => m.toLowerCase().startsWith(t));
}

// Lenient parse of hand-typed input into a 'YYYY-MM-DD' string, or null if
// unrecognized — accepts ISO, D/M/Y, and "4th Jan 2024" / "Jan 4th 2024"
// (with or without the ordinal suffix) so people can type instead of click.
function parseTyped(text) {
  const raw = text.trim();
  if (!raw) return null;

  const tryDate = (y, monthIdx, d) => {
    const date = new Date(y, monthIdx, d);
    if (date.getFullYear() === y && date.getMonth() === monthIdx && date.getDate() === d) {
      return toISO(y, monthIdx, d);
    }
    return null;
  };

  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(raw);
  if (m) return tryDate(Number(m[1]), Number(m[2]) - 1, Number(m[3]));

  m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(raw);
  if (m) return tryDate(Number(m[3]), Number(m[2]) - 1, Number(m[1]));

  m = /^(\d{1,2})(?:st|nd|rd|th)?[\s,]+([A-Za-z]+)\.?,?[\s,]+(\d{4})$/i.exec(raw);
  if (m) {
    const monthIdx = findMonthIndex(m[2]);
    return monthIdx === -1 ? null : tryDate(Number(m[3]), monthIdx, Number(m[1]));
  }

  m = /^([A-Za-z]+)\.?[\s,]+(\d{1,2})(?:st|nd|rd|th)?,?[\s,]+(\d{4})$/i.exec(raw);
  if (m) {
    const monthIdx = findMonthIndex(m[1]);
    return monthIdx === -1 ? null : tryDate(Number(m[3]), monthIdx, Number(m[2]));
  }

  return null;
}

// Drop-in replacement for `<input type="date">`: same value ('YYYY-MM-DD' or
// ''), same onChange({ target: { value } }) shape, plus min/max/disabled/
// required/id — but with a typeable "4th Jan 2024" field (search by typing
// instead of only clicking) and a year field that's itself searchable/
// scrollable instead of the native picker's one-month-at-a-time nav, which
// makes reaching a date decades away (e.g. a staff birthdate) painful.
export function DatePicker({
  id,
  value,
  onChange,
  min,
  max,
  disabled,
  required,
  placeholder = 'Select date',
  className,
  ariaLabel,
  ariaLabelledBy,
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(() => formatDisplay(value));
  const [yearQuery, setYearQuery] = useState('');
  const [yearListOpen, setYearListOpen] = useState(false);
  const containerRef = useRef(null);
  const today = new Date();
  const selectedDate = parseISO(value);

  const [view, setView] = useState(() => {
    const d = selectedDate || today;
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  useEffect(() => {
    setText(formatDisplay(value));
    const d = parseISO(value);
    if (d) setView({ year: d.getFullYear(), month: d.getMonth() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const closePanel = () => {
    setOpen(false);
    setYearListOpen(false);
    setText(formatDisplay(value));
  };

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) closePanel();
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') closePanel();
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, value]);

  const minDate = useMemo(() => parseISO(min), [min]);
  const maxDate = useMemo(() => parseISO(max), [max]);

  const yearRange = useMemo(() => {
    const lo = minDate ? minDate.getFullYear() : today.getFullYear() - 100;
    const hi = maxDate ? maxDate.getFullYear() : today.getFullYear() + 10;
    const years = [];
    for (let y = hi; y >= lo; y -= 1) years.push(y);
    return years;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minDate, maxDate]);

  const filteredYears = useMemo(() => {
    const q = yearQuery.trim();
    if (!q) return yearRange;
    return yearRange.filter((y) => String(y).includes(q));
  }, [yearRange, yearQuery]);

  const isDisabledDay = (year, month, day) => {
    const d = new Date(year, month, day);
    if (minDate && d < minDate) return true;
    if (maxDate && d > maxDate) return true;
    return false;
  };

  const commitISO = (iso) => onChange?.({ target: { value: iso || '' } });

  const selectDay = (year, month, day) => {
    if (isDisabledDay(year, month, day)) return;
    commitISO(toISO(year, month, day));
    setOpen(false);
    setYearListOpen(false);
  };

  const goPrevMonth = () =>
    setView(({ year, month }) => (month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 }));
  const goNextMonth = () =>
    setView(({ year, month }) => (month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 }));
  const goToday = () => setView({ year: today.getFullYear(), month: today.getMonth() });

  const days = useMemo(() => {
    const { year, month } = view;
    const firstOfMonth = new Date(year, month, 1);
    const gridStart = new Date(year, month, 1 - firstOfMonth.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      return {
        key: `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`,
        year: d.getFullYear(),
        month: d.getMonth(),
        day: d.getDate(),
        isCurrentMonth: d.getMonth() === month,
        isToday:
          d.getFullYear() === today.getFullYear() &&
          d.getMonth() === today.getMonth() &&
          d.getDate() === today.getDate(),
        isSelected:
          !!selectedDate &&
          d.getFullYear() === selectedDate.getFullYear() &&
          d.getMonth() === selectedDate.getMonth() &&
          d.getDate() === selectedDate.getDate(),
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, selectedDate]);

  const commitTyped = () => {
    const trimmed = text.trim();
    if (!trimmed) {
      commitISO('');
      return;
    }
    const iso = parseTyped(trimmed);
    const parsedDate = iso && parseISO(iso);
    if (parsedDate && (!minDate || parsedDate >= minDate) && (!maxDate || parsedDate <= maxDate)) {
      commitISO(iso);
      return;
    }
    setText(formatDisplay(value));
  };

  return (
    <div className={`date-picker${className ? ` ${className}` : ''}`} ref={containerRef}>
      <div className={`date-picker-field${disabled ? ' disabled' : ''}`}>
        <input
          id={id}
          type="text"
          className="date-picker-input"
          value={text}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            // Give a click on the panel (day/year/nav) a chance to land
            // before treating this as "user is done typing".
            requestAnimationFrame(() => {
              if (!containerRef.current?.contains(document.activeElement)) commitTyped();
            });
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitTyped();
              setOpen(false);
              setYearListOpen(false);
            }
          }}
        />
        <button
          type="button"
          className="date-picker-trigger-icon"
          disabled={disabled}
          aria-label="Open calendar"
          onClick={() => setOpen((v) => !v)}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.6" />
            <path d="M3 9h18M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {open && !disabled && (
        <div className="date-picker-panel">
          <div className="date-picker-header">
            <button type="button" className="date-picker-nav-btn" onClick={goPrevMonth} aria-label="Previous month">
              ‹
            </button>
            <select
              className="date-picker-month-select"
              aria-label="Month"
              value={view.month}
              onChange={(e) => setView((v) => ({ ...v, month: Number(e.target.value) }))}
            >
              {FULL_MONTHS.map((label, idx) => (
                <option key={label} value={idx}>{label}</option>
              ))}
            </select>
            <div className="date-picker-year-field">
              <button
                type="button"
                className="date-picker-year-trigger"
                aria-haspopup="listbox"
                aria-expanded={yearListOpen}
                onClick={() => setYearListOpen((v) => !v)}
              >
                {view.year}
              </button>
              {yearListOpen && (
                <div className="date-picker-year-panel" role="listbox">
                  <input
                    autoFocus
                    className="date-picker-year-search"
                    placeholder="Search year…"
                    value={yearQuery}
                    onChange={(e) => setYearQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && filteredYears.length > 0) {
                        e.preventDefault();
                        setView((v) => ({ ...v, year: filteredYears[0] }));
                        setYearListOpen(false);
                        setYearQuery('');
                      }
                    }}
                  />
                  <div className="date-picker-year-options">
                    {filteredYears.map((y) => (
                      <button
                        key={y}
                        type="button"
                        className={`date-picker-year-option${y === view.year ? ' selected' : ''}`}
                        onClick={() => {
                          setView((v) => ({ ...v, year: y }));
                          setYearListOpen(false);
                          setYearQuery('');
                        }}
                      >
                        {y}
                      </button>
                    ))}
                    {filteredYears.length === 0 && <p className="date-picker-year-empty">No matches.</p>}
                  </div>
                </div>
              )}
            </div>
            <button type="button" className="date-picker-nav-btn" onClick={goNextMonth} aria-label="Next month">
              ›
            </button>
          </div>

          <div className="date-picker-grid">
            {WEEKDAY_LABELS.map((label) => (
              <span className="date-picker-weekday" key={label}>{label}</span>
            ))}
            {days.map((cell) => (
              <button
                key={cell.key}
                type="button"
                className={[
                  'date-picker-day',
                  !cell.isCurrentMonth && 'date-picker-day-outside',
                  cell.isToday && 'date-picker-day-today',
                  cell.isSelected && 'date-picker-day-selected',
                ].filter(Boolean).join(' ')}
                disabled={isDisabledDay(cell.year, cell.month, cell.day)}
                onClick={() => selectDay(cell.year, cell.month, cell.day)}
              >
                {cell.day}
              </button>
            ))}
          </div>

          <div className="date-picker-footer">
            <button type="button" className="date-picker-footer-btn" onClick={goToday}>Today</button>
            {!required && (
              <button
                type="button"
                className="date-picker-footer-btn"
                onClick={() => {
                  commitISO('');
                  setOpen(false);
                  setYearListOpen(false);
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
