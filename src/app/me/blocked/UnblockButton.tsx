'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export function UnblockButton({ me, blockedId, label }: { me: string; blockedId: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button className="btn small ghost" disabled={busy} onClick={async () => {
      setBusy(true);
      await createClient().from('blocks').delete().eq('blocker_id', me).eq('blocked_id', blockedId);
      setBusy(false); router.refresh();
    }}>{label}</button>
  );
}
