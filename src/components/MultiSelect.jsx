import { useEffect, useMemo, useRef, useState } from 'react';

export function MultiSelect({
  options, values, onChange, placeholder = 'Select…', disabled, ariaLabelledBy, searchable = false,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open && searchable) {
      setQuery('');
      const frame = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(frame);
    }
    return undefined;
  }, [open, searchable]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!searchable || !q) return options;
    return options.filter((option) => option.label.toLowerCase().includes(q));
  }, [options, query, searchable]);

  const toggleValue = (value) => {
    onChange(values.includes(value) ? values.filter((v) => v !== value) : [...values, value]);
  };

  // Select-all/clear-all act on whatever's currently visible (the filtered
  // set), leaving any already-checked options outside the filter untouched.
  const allFilteredSelected = filteredOptions.length > 0 && filteredOptions.every((o) => values.includes(o.value));
  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      const filteredValues = new Set(filteredOptions.map((o) => o.value));
      onChange(values.filter((v) => !filteredValues.has(v)));
    } else {
      onChange([...new Set([...values, ...filteredOptions.map((o) => o.value)])]);
    }
  };

  // A handful of picks reads fine as a joined list; beyond that it's just
  // noise in the trigger, so switch to a count once there's enough to matter.
  const selectedLabels = options.filter((o) => values.includes(o.value)).map((o) => o.label);
  const summary = selectedLabels.length === 0
    ? placeholder
    : selectedLabels.length <= 3
      ? selectedLabels.join(', ')
      : `${selectedLabels.length} selected`;

  return (
    <div className="multi-select" ref={containerRef}>
      <button
        type="button"
        className="multi-select-trigger"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={ariaLabelledBy}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="multi-select-summary">{summary}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="multi-select-panel" role="listbox" aria-multiselectable="true">
          {searchable && (
            <input
              ref={inputRef}
              className="multi-select-search"
              placeholder="Search…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          {options.length === 0 ? (
            <p className="multi-select-empty">No options</p>
          ) : filteredOptions.length === 0 ? (
            <p className="multi-select-empty">No matches.</p>
          ) : (
            <>
              <button type="button" className="multi-select-select-all" onClick={toggleSelectAll}>
                {allFilteredSelected ? 'Clear all' : 'Select all'}
              </button>
              {filteredOptions.map((option) => (
                <label key={option.value} className="multi-select-option">
                  <input
                    type="checkbox"
                    checked={values.includes(option.value)}
                    onChange={() => toggleValue(option.value)}
                  />
                  {option.label}
                </label>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
