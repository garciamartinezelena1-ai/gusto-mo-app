'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Icon } from '@/components/Icon';
import { SafetyMenu } from '@/components/SafetyMenu';

/** Bottom action bar of a listing in the app: chat with the seller, favourite, share, report/block. */
export function AppActions({ listingId, signedIn, fav, title, sellerId, sellerName, canContact }: { listingId: string; signedIn: boolean; fav: boolean; title: string; sellerId: string; sellerName: string; canContact: boolean }) {
  const t = useTranslations('listing');
  const tch = useTranslations('chat');
  const router = useRouter();
  const [on, setOn] = useState(fav);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const next = `/app/signin?next=${encodeURIComponent(`/app/listing/${listingId}`)}`;

  const contact = async () => {
    if (!signedIn) return router.push(next);
    setBusy(true); setErr('');
    const { data, error } = await createClient().rpc('start_conversation', { p_listing: listingId });
    setBusy(false);
    if (error || !data) return setErr(tch('contactError'));
    router.push(`/app/chat/${data}`);
  };
  const toggle = async () => {
    if (!signedIn) return router.push(next);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push(next);
    const v = !on; setOn(v);
    const { error } = v
      ? await supabase.from('favorites').insert({ user_id: user.id, listing_id: listingId })
      : await supabase.from('favorites').delete().eq('user_id', user.id).eq('listing_id', listingId);
    if (error) setOn(!v);
  };
  const share = async () => {
    const url = location.href;
    if (navigator.share) { try { await navigator.share({ title, url }); } catch { /* cancelled */ } } else await navigator.clipboard?.writeText(url);
  };
  return (
    <div style={{ padding: '10px 16px calc(10px + env(safe-area-inset-bottom,0px))', background: 'rgba(255,255,255,.92)', borderTop: '1px solid var(--line)' }}>
      {err && <p className="error" role="alert" style={{ margin: '0 0 8px' }}>{err}</p>}
      <div style={{ display: 'flex', gap: 8 }}>
        {canContact
          ? <button type="button" className="btn" style={{ flex: 1 }} onClick={contact} disabled={busy}><Icon name="chat" size={20} />{tch('contact')}</button>
          : <button type="button" className="btn" style={{ flex: 1 }} disabled>{t('status.sold')}</button>}
        <button type="button" className="btn ghost" style={{ width: 54, flex: 'none' }} onClick={toggle} aria-pressed={on} aria-label={on ? t('unfavorite') : t('favorite')}><Icon name="heart" size={20} /></button>
        <button type="button" className="btn ghost" style={{ width: 54, flex: 'none' }} onClick={share} aria-label={t('share')}><Icon name="share" size={20} /></button>
        <SafetyMenu listingId={listingId} userId={sellerId} userName={sellerName} />
      </div>
    </div>
  );
}
