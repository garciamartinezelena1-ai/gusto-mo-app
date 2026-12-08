// Decides when the public listing feed may come from the shared server cache.
// Rule: the shared cache holds the ANONYMOUS view only. A signed-in visitor gets a live, personalised read because
// row-level security hides sellers they blocked (and shows their own items), and that must never leak through a shared cache.

export const FEED_REVALIDATE_SECONDS = 60;
export const FEED_CACHE_TAG = 'listings';

/** Supabase stores the session in cookies named sb-<project>-auth-token (possibly chunked as .0, .1). The PKCE
 *  code-verifier cookie exists before login completes and does not mean "signed in". */
export function hasSessionCookie(names: string[]): boolean {
  return names.some((n) => n.startsWith('sb-') && n.includes('-auth-token') && !n.endsWith('code-verifier'));
}

/** Free-text searches and filtered searches are never cached (unbounded number of distinct keys); the plain feed and category pages are. */
export function canUseSharedCache(opts: { signedIn: boolean; q?: string; filtered?: boolean }): boolean {
  return !opts.signedIn && !opts.q && !opts.filtered;
}
