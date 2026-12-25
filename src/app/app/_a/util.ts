/** "5m", "2h", "3d", "2w": how long ago, same short style as the prototype. */
export function ago(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return '';
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 604800) return `${Math.floor(s / 86400)}d`;
  return `${Math.floor(s / 604800)}w`;
}

const TINTS = ['#E89A1C', '#1F8FB8', '#C25586', '#2F9E6B', '#7C5CD6', '#D2603A'];
/** Stable colour for an avatar without a photo. */
export const tint = (s: string) => TINTS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length];
