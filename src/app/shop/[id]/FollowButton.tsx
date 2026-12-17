'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';

export function FollowButton({ shopId, userId, following: f0 }: { shopId: string; userId: string | null; following: boolean }) {
  const t = useTranslations('shop');
  const router = useRouter();
  const [following, setF] = useState(f0);
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    if (!userId) return router.push('/signin');
    setBusy(true);
    const db = createClient();
    const { error } = following
      ? await db.from('shop_follows').delete().eq('shop_id', shopId).eq('user_id', userId)
      : await db.from('shop_follows').insert({ shop_id: shopId, user_id: userId });
    setBusy(false);
    if (!error) setF(!following);
  };
  return <button type="button" className={following ? 'btn small ghost' : 'btn small'} disabled={busy} aria-pressed={following} onClick={toggle}>{following ? t('following') : t('follow')}</button>;
}
