import { safeNext } from '@/lib/safe-next';

/** Post-login target inside the app: same-site paths only, and anything that is not under /app (e.g. a web "/" or "/me") becomes the app home. */
export function appNext(raw: string | null | undefined, fallback = '/app'): string {
  const n = safeNext(raw, fallback);
  return /^\/app(\/|\?|#|$)/.test(n) ? n : fallback;
}
