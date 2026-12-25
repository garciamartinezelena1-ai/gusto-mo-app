'use client';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';

/** Bottom sheet of the app (prototype style). Closes on Escape or a tap outside. */
export function AppSheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  // Rendered inside the app frame itself, so a sheet opened from a clipped container (the green header) still covers the whole screen.
  const host = typeof document !== 'undefined' ? document.querySelector('.ga') : null;
  const node = (
    <div className="sheet-bg" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} style={{ maxHeight: '88%', overflowY: 'auto' }}>
        <div className="grab" />
        {title && <h3 className="disp" style={{ margin: '0 0 12px', fontSize: 20 }}>{title}</h3>}
        {children}
      </div>
    </div>
  );
  return host ? createPortal(node, host) : node;
}
