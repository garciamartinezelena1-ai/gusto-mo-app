'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Icon } from '@/components/Icon';
import { SafetyMenu } from '@/components/SafetyMenu';

export function ListingActions({ listingId, signedIn, fav, title, sellerId, sellerName, isOwner }: { listingId: string; signedIn: boolean; fav: boolean; title: string; sellerId: string; sellerName: string; isOwner: boolean }) {
  const t = useTranslations('listing');
  const router = useRouter();
  const [on, setOn] = useState(fav);
  const toggle = async () => {
    if (!signedIn) return router.push(`/signin?next=${encodeURIComponent(`/listing/${listingId}`)}`);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push(`/signin?next=${encodeURIComponent(`/listing/${listingId}`)}`);
    const next = !on; setOn(next);
    const { error } = next
      ? await supabase.from('favorites').insert({ user_id: user.id, listing_id: listingId })
      : await supabase.from('favorites').delete().eq('user_id', user.id).eq('listing_id', listingId);
    if (error) setOn(!next);
  };
  const share = async () => {
    const url = location.href;
    if (navigator.share) { try { await navigator.share({ title, url }); } catch { /* cancelled */ } } else await navigator.clipboard?.writeText(url);
  };
  return (
    <>
      <button type="button" className="btn ghost" style={{ height: 54 }} onClick={share} aria-label={t('share')}><Icon name="share" size={20} /></button>
      <button type="button" className="btn ghost" onClick={toggle} aria-pressed={on} aria-label={on ? t('unfavorite') : t('favorite')}
        style={{ height: 54, color: on ? 'var(--danger)' : undefined }}><Icon name="heart" size={20} /></button>
      {!isOwner && <SafetyMenu listingId={listingId} userId={sellerId} userName={sellerName} />}
    </>
  );
}
