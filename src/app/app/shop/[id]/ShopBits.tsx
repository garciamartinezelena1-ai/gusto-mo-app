'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Icon } from '@/components/Icon';

/** Back and share buttons floating over the cover of a shop. */
export function CoverButtons({ title }: { title: string }) {
  const t = useTranslations('listing');
  const ta = useTranslations('appSearch');
  const router = useRouter();
  const share = async () => {
    const url = location.href;
    if (navigator.share) { try { await navigator.share({ title, url }); } catch { /* cancelled */ } } else await navigator.clipboard?.writeText(url);
  };
  return (
    <div style={{ position: 'absolute', top: 14, left: 14, right: 14, display: 'flex' }}>
      <button type="button" className="ib solid" aria-label={ta('back')} onClick={() => (window.history.length > 1 ? router.back() : router.push('/app/search?st=shops'))}><Icon name="back" size={22} /></button>
      <span style={{ flex: 1 }} />
      <button type="button" className="ib solid" aria-label={t('share')} onClick={share}><Icon name="share" size={22} /></button>
    </div>
  );
}

/** "Message": chats with the owner about the shop's most recent listing (chats always belong to a listing). */
export function MessageBtn({ listingId, signedIn }: { listingId: string; signedIn: boolean }) {
  const t = useTranslations('appSearch');
  const tch = useTranslations('chat');
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    if (!signedIn) return router.push(`/app/signin?next=${encodeURIComponent(location.pathname)}`);
    setBusy(true); setErr('');
    const { data, error } = await createClient().rpc('start_conversation', { p_listing: listingId });
    setBusy(false);
    if (error || !data) return setErr(tch('contactError'));
    router.push(`/app/chat/${data}`);
  };
  return (<>
    <button type="button" className="btn" style={{ flex: 1, width: 'auto' }} disabled={busy} onClick={go}><Icon name="chat" size={20} />{t('message')}</button>
    {err && <p className="error" role="alert" style={{ margin: 0, flexBasis: '100%' }}>{err}</p>}
  </>);
}
