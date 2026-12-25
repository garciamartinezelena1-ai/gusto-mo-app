'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Icon } from '@/components/Icon';
import { SafetyMenu } from '@/components/SafetyMenu';

/** Starts the chat with the seller (the purchase itself is agreed in the chat and done in person). */
function useContact(listingId: string, signedIn: boolean) {
  const tch = useTranslations('chat');
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const contact = async () => {
    if (!signedIn) return router.push(`/app/signin?next=${encodeURIComponent(`/app/listing/${listingId}`)}`);
    setBusy(true); setErr('');
    const { data, error } = await createClient().rpc('start_conversation', { p_listing: listingId });
    setBusy(false);
    if (error || !data) return setErr(tch('contactError'));
    router.push(`/app/chat/${data}`);
  };
  return { contact, busy, err };
}

/** "Itanong ang last price": the chat is where offers are made. */
export function AskPrice({ listingId, signedIn }: { listingId: string; signedIn: boolean }) {
  const t = useTranslations('appSearch');
  const { contact, busy } = useContact(listingId, signedIn);
  return <button type="button" className="a-link" onClick={contact} disabled={busy}><Icon name="hand" size={18} />{t('askPrice')}</button>;
}

/** Bottom bar: one big "Chat with seller" button, like the prototype. */
export function AppActions({ listingId, signedIn, canContact, soldLabel }: { listingId: string; signedIn: boolean; canContact: boolean; soldLabel: string }) {
  const tch = useTranslations('chat');
  const { contact, busy, err } = useContact(listingId, signedIn);
  return (
    <div className="a-bottom" style={{ flexDirection: 'column', gap: 6 }}>
      {err && <p className="error" role="alert" style={{ margin: 0 }}>{err}</p>}
      {canContact
        ? <button type="button" className="btn" onClick={contact} disabled={busy}><Icon name="chat" size={20} />{tch('contact')}</button>
        : <button type="button" className="btn" disabled>{soldLabel}</button>}
    </div>
  );
}

/** "Report this listing": the row looks like the prototype, the shared safety sheet (report / block) opens from it. */
export function ReportRow({ listingId, sellerId, sellerName, label }: { listingId: string; sellerId: string; sellerName: string; label: string }) {
  return (
    <div className="a-report" style={{ position: 'relative', minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'var(--m)', fontSize: 13 }}>
      <Icon name="flag" size={16} />{label}
      <span style={{ position: 'absolute', inset: 0, opacity: 0, display: 'flex' }}><span style={{ flex: 1, display: 'flex' }} className="a-overlay-btn"><SafetyMenu listingId={listingId} userId={sellerId} userName={sellerName} /></span></span>
    </div>
  );
}
