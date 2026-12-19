'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Icon } from '@/components/Icon';

/** "Contact seller": opens (or reuses) the conversation for this listing through the start_conversation function. */
export function ContactButton({ listingId, signedIn }: { listingId: string; signedIn: boolean }) {
  const t = useTranslations('chat');
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    if (!signedIn) return router.push(`/signin?next=${encodeURIComponent(`/listing/${listingId}`)}`);
    setBusy(true); setErr('');
    const { data, error } = await createClient().rpc('start_conversation', { p_listing: listingId });
    setBusy(false);
    if (error || !data) return setErr(t('contactError'));
    router.push(`/chat/${data}`);
  };
  return (
    <div style={{ display: 'grid', gap: 8, flex: 1 }}>
      <button className="btn" style={{ height: 54, fontSize: 16 }} onClick={go} disabled={busy}><Icon name="chat" size={20} />{signedIn ? t('contact') : t('contactSignIn')}</button>
      {err && <p className="error" role="alert">{err}</p>}
    </div>
  );
}
