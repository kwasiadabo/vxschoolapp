import { useEffect, useRef, useState } from 'react';

// Every Modal renders as a full-height drawer docked to the right edge —
// the plain window.confirm-style ConfirmDialog (ConfirmContext.jsx) is a
// wholly separate component/markup and is unaffected by this.

// React unmounts on `open: false` immediately, which gives a CSS exit
// transition no time to play — so closing is staged in two steps here: keep
// rendering with a `-closing` class for CLOSE_ANIMATION_MS (driving
// modal-fade-out/modal-drawer-out in index.css), then actually unmount.
// 1040ms = .modal-panel-drawer's 650ms entrance slowed by 60%, so closing
// reads noticeably more deliberate than opening; the plain (non-drawer)
// fade/scale close in index.css is slowed the same way off its own 180ms.
const CLOSE_ANIMATION_MS = 1040;
const prefersReducedMotion = () => (
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
);

function ChevronCloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Modal({
  open, onClose, title, children, wide, xwide, tall, top, panelClassName, overlayClassName, style,
  closeIcon, closeLabel = 'Hide',
}) {
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const wasOpenRef = useRef(open);
  const closeTimerRef = useRef(null);

  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = open;

    if (open) {
      clearTimeout(closeTimerRef.current);
      setClosing(false);
      setRendered(true);
      return undefined;
    }

    if (!wasOpen) return undefined; // was already closed — nothing to animate
    setClosing(true);
    const duration = prefersReducedMotion() ? 0 : CLOSE_ANIMATION_MS;
    closeTimerRef.current = setTimeout(() => {
      setRendered(false);
      setClosing(false);
    }, duration);
    return () => clearTimeout(closeTimerRef.current);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!rendered) return null;

  return (
    <div
      className={`modal-overlay modal-overlay-drawer${tall ? ' modal-overlay-tall' : ''}${top ? ' modal-overlay-top' : ''}${closing ? ' modal-overlay-closing' : ''}${overlayClassName ? ` ${overlayClassName}` : ''}`}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className={`modal-panel modal-panel-drawer${xwide ? ' modal-panel-xwide' : wide ? ' modal-panel-wide' : ''}${tall ? ' modal-panel-tall' : ''}${closing ? ' modal-panel-closing' : ''}${panelClassName ? ` ${panelClassName}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={style}
      >
        <div className="modal-header">
          <h3>{title}</h3>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label={closeLabel}
            title={closeLabel}
          >
            {closeIcon || <ChevronCloseIcon />}
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
