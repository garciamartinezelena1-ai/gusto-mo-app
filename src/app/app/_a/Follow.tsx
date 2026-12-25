'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { XIcon } from './icons';

/** Follow / Following for a shop, in the two looks of the prototype (small chip in lists, big button on the shop page). */
export function FollowBtn({ shopId, following: f0, signedIn, variant = 'chip' }: { shopId: string; following: boolean; signedIn: boolean; variant?: 'chip' | 'big' }) {
  const t = useTranslations('appSearch');
  const router = useRouter();
  const [on, setOn] = useState(f0);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    const next = `/app/signin?next=${encodeURIComponent(location.pathname + location.search)}`;
    if (!signedIn) return router.push(next);
    const db = createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user) return router.push(next);
    setBusy(true);
    const { error } = on ? await db.from('shop_follows').delete().eq('shop_id', shopId).eq('user_id', user.id) : await db.from('shop_follows').insert({ shop_id: shopId, user_id: user.id });
    setBusy(false);
    if (!error || error.code === '23505') { setOn(!on); router.refresh(); }
  };
  if (variant === 'big') return <button type="button" className="btn ghost" style={{ width: 'auto', padding: '0 16px' }} disabled={busy} aria-pressed={on} onClick={go}><XIcon name="user" size={20} />{on ? t('following') : t('follow')}</button>;
  return <button type="button" className={`chip a-fchip${on ? ' sel' : ''}`} disabled={busy} aria-pressed={on} onClick={go}>{on ? t('following') : t('follow')}</button>;
}
