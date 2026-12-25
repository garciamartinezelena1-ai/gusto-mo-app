'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import type { ListingCard } from '@/lib/listings';
import { AppCard } from '../../AppCard';
import { Icon } from '@/components/Icon';

/** Saved listings. The heart is filled (like the prototype); tapping it removes the favourite for real. */
export function FavGrid({ userId, items }: { userId: string; items: ListingCard[] }) {
  const t = useTranslations('listing');
  const [gone, setGone] = useState<Set<string>>(new Set());
  const unsave = async (id: string) => {
    const { error } = await createClient().from('favorites').delete().eq('user_id', userId).eq('listing_id', id);
    if (!error) setGone((cur) => new Set(cur).add(id));
  };
  return (
    <div className="grid">
      {items.filter((it) => !gone.has(it.id)).map((it) => (
        <div key={it.id} style={{ position: 'relative', display: 'flex', flexDirection: 'column' }}>
          <AppCard it={it} />
          <button type="button" className="fav on" aria-label={t('unfavorite')} onClick={() => unsave(it.id)}><Icon name="heart" size={18} /></button>
        </div>
      ))}
    </div>
  );
}
