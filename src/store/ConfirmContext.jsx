import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const ConfirmContext = createContext(null);

function WarningIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.5 22 20.5H2L12 3.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 10v4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="17.3" r="1" fill="currentColor" />
    </svg>
  );
}

function QuestionIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M9.5 9.8a2.5 2.5 0 1 1 3.7 2.2c-.9.5-1.2 1-1.2 2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="16.8" r="1" fill="currentColor" />
    </svg>
  );
}

function ConfirmDialog({ request, onChoice }) {
  useEffect(() => {
    if (!request) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onChoice(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [request, onChoice]);

  if (!request) return null;
  const {
    title, message, confirmLabel, cancelLabel, tone,
  } = request;

  return (
    <div
      className="confirm-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onChoice(false)}
    >
      <div className="confirm-panel" role="alertdialog" aria-modal="true" aria-label={title}>
        <span className={`confirm-icon${tone === 'danger' ? ' confirm-icon-danger' : ''}`}>
          {tone === 'danger' ? <WarningIcon /> : <QuestionIcon />}
        </span>
        <h3 className="confirm-title">{title}</h3>
        <p className="confirm-message">{message}</p>
        <div className="confirm-actions">
          <button type="button" className="confirm-button-cancel" onClick={() => onChoice(false)}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`confirm-button-confirm${tone === 'danger' ? ' confirm-button-danger' : ''}`}
            onClick={() => onChoice(true)}
            autoFocus
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// A promise-based, styled replacement for window.confirm — resolves true/false
// the same way, so call sites just add `await` rather than restructuring
// their control flow. Only one confirmation can be pending at a time (same
// assumption window.confirm made, being synchronous/blocking).
export function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null);
  const resolveRef = useRef(null);

  const confirm = useCallback((options) => {
    const opts = typeof options === 'string' ? { message: options } : options;
    const {
      title = 'Are you sure?',
      message,
      confirmLabel = 'Confirm',
      cancelLabel = 'Cancel',
      tone = 'default',
    } = opts;

    return new Promise((resolve) => {
      resolveRef.current = resolve;
      setRequest({
        title, message, confirmLabel, cancelLabel, tone,
      });
    });
  }, []);

  const onChoice = useCallback((value) => {
    setRequest(null);
    resolveRef.current?.(value);
    resolveRef.current = null;
  }, []);

  const value = useMemo(() => confirm, [confirm]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <ConfirmDialog request={request} onChoice={onChoice} />
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within ConfirmProvider');
  return ctx;
}
