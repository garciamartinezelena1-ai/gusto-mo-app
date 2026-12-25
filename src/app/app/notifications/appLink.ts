import { safeLink } from '@/lib/notifications';

// Web screens that have an app twin: a notification link to one of them must open the app screen, not the website.
const MIRRORED = /^\/(chat|listing|u|shop|inbox|notifications|me|search|sell|map|setup)(\/|\?|#|$)/;

/** Where a tapped notification goes: same-app links only, web paths mapped to /app/..., legal/plans/admin stay on the web on purpose. */
export function appLink(link: string | null | undefined): string | null {
  const to = safeLink(link);
  if (!to) return null;
  return MIRRORED.test(to) ? `/app${to}` : to;
}
