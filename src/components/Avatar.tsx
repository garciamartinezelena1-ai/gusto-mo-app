import { avatarUrl } from '@/lib/profile';

/** Profile photo, or the first letter of the name on the brand gradient when there is none. */
export function Avatar({ path, name, size = 56 }: { path?: string | null; name?: string | null; size?: number }) {
  const url = avatarUrl(path);
  const box = { width: size, height: size, borderRadius: '50%', flex: 'none', overflow: 'hidden', display: 'grid', placeItems: 'center' } as const;
  // eslint-disable-next-line @next/next/no-img-element
  if (url) return <img src={url} alt="" width={size} height={size} style={{ ...box, objectFit: 'cover' }} />;
  return <span aria-hidden style={{ ...box, background: 'linear-gradient(145deg,var(--brand),var(--brand-deep))', color: '#fff', fontWeight: 800, fontSize: size * 0.4 }}>{(name ?? '?').trim().slice(0, 1).toUpperCase() || '?'}</span>;
}
