'use client';
import { useState } from 'react';
import { signOutNow } from '@/lib/signout';
import { Icon } from '@/components/Icon';

export function IntroAgain({ label }: { label: string }) {
  return (
    <button type="button" className="list-row" onClick={() => { document.cookie = 'gm_intro=; path=/; max-age=0'; window.location.assign(window.location.pathname.startsWith('/app') ? '/app/welcome' : '/welcome'); }}>
      <Icon name="play" size={20} /><span style={{ flex: 1 }}>{label}</span>
    </button>
  );
}
export function SignOut({ label }: { label: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className="list-row" disabled={busy} onClick={async () => { setBusy(true); await signOutNow(); }}>
      <Icon name="logout" size={20} /><span style={{ flex: 1 }}>{label}</span>
    </button>
  );
}
