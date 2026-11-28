export function LogoMark({ size = 40, light = false }: { size?: number; light?: boolean }) {
  const bag = light ? '#fff' : '#00C2A8';
  const handle = light ? '#fff' : '#008F7A';
  const smile = light ? '#00A58F' : '#fff';
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M17 17v-4a7 7 0 0 1 14 0v4" fill="none" stroke={handle} strokeWidth="4" strokeLinecap="round" />
      <path d="M10 16h28a3 3 0 0 1 3 3l2 21a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4l2-21a3 3 0 0 1 3-3z" fill={bag} />
      <path d="M16 27a8 8 0 0 0 16 0" fill="none" stroke={smile} strokeWidth="4" strokeLinecap="round" />
      <path d="M38 4l-3 6M45 10l-6 3" stroke={bag} strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ size = 26, light = false }: { size?: number; light?: boolean }) {
  return (
    <span className="wordmark" style={{ fontSize: size, color: light ? '#fff' : 'var(--brand-deep)', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <LogoMark size={size * 1.3} light={light} />
      Gusto Mo
    </span>
  );
}
