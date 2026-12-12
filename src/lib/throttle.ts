// Tiny in-memory rate limiter. Per server instance only (serverless instances do not share memory), so it is a brake
// against abuse and accidents, not a guarantee; the database rules stay the real protection.
const seen = new Map<string, number>();
export function allow(key: string, windowMs: number, now = Date.now()): boolean {
  const last = seen.get(key);
  if (last !== undefined && now - last < windowMs) return false;
  seen.set(key, now);
  if (seen.size > 5000) for (const [k, t] of seen) if (now - t > 60_000) seen.delete(k);
  return true;
}
export const _resetThrottle = () => seen.clear();
