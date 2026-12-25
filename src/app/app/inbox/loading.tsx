/** Shown while this /app screen loads (not on search, where the field must keep what you type): skeleton blocks in the app's own look, never a blank screen. */
export default function Loading() {
  return (
    <div className="view scroll" aria-busy="true" aria-live="polite">
      <div className="sk" style={{ height: 120, borderRadius: '0 0 28px 28px' }} />
      <div style={{ padding: 16, display: 'grid', gap: 12 }}>
        <div className="sk" style={{ height: 44, borderRadius: 14 }} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {[0, 1, 2, 3].map((i) => <div key={i} className="sk" style={{ height: 170, borderRadius: 16 }} />)}
        </div>
      </div>
    </div>
  );
}
