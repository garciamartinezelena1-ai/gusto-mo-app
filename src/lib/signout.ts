import { createClient } from '@/lib/supabase/client';

/** Signs out of this browser/app and reloads from scratch so no screen keeps the old account. */
export async function signOutNow() {
  const db = createClient();
  try { // stop pushes for this account from reaching a phone that is no longer signed in
    const tok = localStorage.getItem('gm_push_token');
    if (tok) { await db.from('push_tokens').delete().eq('token', tok); localStorage.removeItem('gm_push_token'); }
  } catch { /* best effort */ }
  try { await db.auth.signOut({ scope: 'local' }); } catch { /* an expired session still has to leave this browser */ }
  // full page load (not a client-side navigation): clears the router cache
  window.location.assign(window.location.pathname.startsWith('/app') ? '/app' : '/');
}
