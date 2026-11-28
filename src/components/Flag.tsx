// Language flags are SVG (no emoji flags). Simplified, recognisable artwork.
export function Flag({ code, size = 28 }: { code: 'tl' | 'en' | 'es'; size?: number }) {
  const h = (size * 2) / 3;
  const common = { width: size, height: h, viewBox: '0 0 30 20', 'aria-hidden': true as const, style: { borderRadius: 4, flexShrink: 0, boxShadow: '0 0 0 1px rgba(0,0,0,.12)' } };
  if (code === 'tl')
    return (
      <svg {...common}>
        <rect width="30" height="10" fill="#0038A8" /><rect y="10" width="30" height="10" fill="#CE1126" />
        <path d="M0 0l15 10L0 20z" fill="#fff" /><circle cx="5" cy="10" r="2.2" fill="#FCD116" />
      </svg>
    );
  if (code === 'es')
    return (
      <svg {...common}>
        <rect width="30" height="20" fill="#AA151B" /><rect y="5" width="30" height="10" fill="#F1BF00" />
      </svg>
    );
  return (
    <svg {...common}>
      <rect width="30" height="20" fill="#012169" />
      <path d="M0 0l30 20M30 0L0 20" stroke="#fff" strokeWidth="4" /><path d="M0 0l30 20M30 0L0 20" stroke="#C8102E" strokeWidth="1.6" />
      <path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth="6" /><path d="M15 0v20M0 10h30" stroke="#C8102E" strokeWidth="3.4" />
    </svg>
  );
}
