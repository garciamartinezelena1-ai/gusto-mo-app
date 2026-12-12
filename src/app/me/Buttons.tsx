'use client';
import { useRouter } from 'next/navigation';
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
  const router = useRouter();
  return (
    <button type="button" className="list-row" onClick={async () => {
      const db = createClient();
      try { // stop pushes for this account from reaching a phone that is no longer signed in
        const tok = localStorage.getItem('gm_push_token');
        if (tok) { await db.from('push_tokens').delete().eq('token', tok); localStorage.removeItem('gm_push_token'); }
      } catch { /* best effort */ }
      await db.auth.signOut(); router.replace('/'); router.refresh(); }}>
      <Icon name="logout" size={20} /><span style={{ flex: 1 }}>{label}</span>
    </button>
  );
}
