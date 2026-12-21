'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Icon } from '@/components/Icon';

export function IntroAgain({ label }: { label: string }) {
  return (
    <button type="button" className="list-row" onClick={() => { document.cookie = 'gm_intro=; path=/; max-age=0'; window.location.assign('/welcome'); }}>
      <Icon name="play" size={20} /><span style={{ flex: 1 }}>{label}</span>
    </button>
  );
}
export function SignOut({ label }: { label: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className="list-row" disabled={busy} onClick={async () => {
      setBusy(true);
      const db = createClient();
      try { // stop pushes for this account from reaching a phone that is no longer signed in
        const tok = localStorage.getItem('gm_push_token');
        if (tok) { await db.from('push_tokens').delete().eq('token', tok); localStorage.removeItem('gm_push_token'); }
      } catch { /* best effort */ }
      try { await db.auth.signOut({ scope: 'local' }); } catch { /* an expired session still has to leave this browser */ }
      // full page load (not a client-side navigation): clears the router cache so no screen keeps showing the old account
      window.location.assign('/');
    }}>
      <Icon name="logout" size={20} /><span style={{ flex: 1 }}>{label}</span>
    </button>
  );
}
