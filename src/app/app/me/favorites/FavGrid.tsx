'use client';
import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import type { ListingCard } from '@/lib/listings';
import { AppCard } from '../../AppCard';
import { Icon } from '@/components/Icon';

/** Saved listings. The heart is filled (like the prototype); tapping it removes the favourite for real. */
export function FavGrid({ userId, items }: { userId: string; items: ListingCard[] }) {
  const t = useTranslations('listing');
  const tp = useTranslations('profile');
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState(false);
  const busy = useRef(new Set<string>());
  const unsave = async (id: string) => {
    if (busy.current.has(id)) return;
    busy.current.add(id); setFailed(false);
    try {
      const { error } = await createClient().from('favorites').delete().eq('user_id', userId).eq('listing_id', id);
      if (error) setFailed(true); else setGone((cur) => new Set(cur).add(id));
    } catch { setFailed(true); } finally { busy.current.delete(id); }
  };
  if (items.every((it) => gone.has(it.id))) return <div className="empty"><Icon name="heart" size={44} stroke={1.5} /><p>{tp('noFavorites')}</p></div>;
  return (
    <>
    {failed && <p className="error" role="alert" style={{ padding: '0 16px' }}>{tp('error')}</p>}
    <div className="grid">
      {items.filter((it) => !gone.has(it.id)).map((it) => (
        <div key={it.id} style={{ position: 'relative', display: 'flex', flexDirection: 'column' }}>
          <AppCard it={it} />
          <button type="button" className="fav on" aria-label={t('unfavorite')} onClick={() => unsave(it.id)}><Icon name="heart" size={18} /></button>
        </div>
      ))}
    </div>
    </>
  );
}
