import { avatarUrl } from '@/lib/profile';
import { tint } from './util';

/** Round avatar of the app: the photo, or the initial on a colour (prototype `.av`). */
export function Av({ path, name, size = 48, seed }: { path?: string | null; name?: string | null; size?: number; seed?: string }) {
  const url = avatarUrl(path);
  const base = { width: size, height: size, fontSize: Math.round(size * 0.4), flex: 'none' } as const;
  if (url) return <span className="av" role="img" aria-label={name ?? ''} style={{ ...base, background: `#DCE6E3 url(${url}) center/cover` }} />;
  return <span className="av" aria-hidden style={{ ...base, background: tint(seed ?? name ?? '?') }}>{(name ?? '?').trim().slice(0, 1).toUpperCase() || '?'}</span>;
}
