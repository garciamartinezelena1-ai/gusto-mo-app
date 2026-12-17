import Link from 'next/link';

export function PgLogoMark({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M17 17v-4a7 7 0 0 1 14 0v4" fill="none" stroke="#008F7A" strokeWidth="4" strokeLinecap="round" />
      <path d="M10 16h28a3 3 0 0 1 3 3l2 21a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4l2-21a3 3 0 0 1 3-3z" fill="#00C2A8" />
      <path d="M16 27a8 8 0 0 0 16 0" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <path d="M38 4l-3 6M45 10l-6 3" stroke="#00C2A8" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}
export function PgLogo({ size = 38 }: { size?: number }) {
  return <Link className="logo" href="/" aria-label="Gusto Mo"><PgLogoMark size={size} /><b>Gusto <span>Mo</span></b></Link>;
}
