'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import cats from '@/data/categories.json';
import { createClient } from '@/lib/supabase/client';
import { Icon, type IconName } from '@/components/Icon';
import { XIcon } from './icons';
import { ago } from './util';
import type { ACardData } from './data';

const price = (n: number) => `₱${Math.round(n / 100).toLocaleString('en-US')}`;

/** Heart button on a card (also used on the listing screen): saves to favourites, sends guests to sign in. */
export function FavButton({ listingId, on: on0, signedIn, className = 'fav', size = 20 }: { listingId: string; on: boolean; signedIn: boolean; className?: string; size?: number }) {
  const t = useTranslations('listing');
  const router = useRouter();
  const [on, setOn] = useState(on0);
  const busy = useRef(false); // a fast double tap must not send two opposite requests that race
  const toggle = async (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (busy.current) return;
    if (!signedIn) return router.push(`/app/signin?next=${encodeURIComponent(location.pathname + location.search)}`);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push(`/app/signin?next=${encodeURIComponent(location.pathname + location.search)}`);
    const v = !on; setOn(v); busy.current = true;
    try {
      const { error } = v
        ? await supabase.from('favorites').insert({ user_id: user.id, listing_id: listingId })
        : await supabase.from('favorites').delete().eq('user_id', user.id).eq('listing_id', listingId);
      if (error && error.code !== '23505') setOn(!v);
    } catch { setOn(!v); } finally { busy.current = false; }
  };
  return (
    <button type="button" className={`${className}${on ? ' on' : ''}`} aria-pressed={on} aria-label={on ? t('unfavorite') : t('favorite')} onClick={toggle}
      style={className.includes('solid') ? { color: on ? '#E4572E' : 'var(--t)' } : undefined}>
      <svg width={size} height={size} viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z" /></svg>
    </button>
  );
}

/** Listing card of the prototype: art or photo, heart, BOOSTED tag, price, title, plan badge, place · age. */
export function ACard({ it, plan, boosted, fav, signedIn, height = 132 }: { it: ACardData; plan?: 'plus' | 'business' | null; boosted?: boolean; fav: boolean; signedIn: boolean; height?: number }) {
  const ta = useTranslations('appSearch');
  const c = cats.find((x) => x.id === it.category_id);
  const off = it.status === 'sold' ? ta('sold') : it.status === 'reserved' ? ta('reserved') : null;
  return (
    <div className="card">
      <Link href={`/app/listing/${it.id}`} className="cardlink" aria-label={it.title}>
        {off && <span className={`tag${it.status === 'sold' ? ' sold' : ''}`}>{off}</span>}
        {it.photo
          ? <div className="art" style={{ height, background: `#DCE6E3 url(${it.photo}) center/cover` }}>{boosted && <span className="a-boost"><XIcon name="rocket" size={12} stroke={2.2} />{ta('boosted')}</span>}</div>
          : <div className="art" style={{ height, background: c ? `linear-gradient(140deg,${c.color},${c.color2})` : '#DCE6E3', color: '#fff' }}>
            {c && <Icon name={c.icon as IconName} size={48} stroke={1.6} />}
            {boosted && <span className="a-boost"><XIcon name="rocket" size={12} stroke={2.2} />{ta('boosted')}</span>}
          </div>}
        <div className="info">
          <div className="pr disp">{price(it.price_centavos)}{it.was && it.was > it.price_centavos ? <s style={{ fontSize: 12, fontWeight: 500, marginLeft: 6, color: 'var(--m)' }}>{price(it.was)}</s> : null}</div>
          <div className="ti">{it.title}</div>
          {plan && <div style={{ marginTop: 2 }}><span className={plan === 'business' ? 'bzb' : 'plb'}>{plan === 'business' ? 'BUSINESS' : '★ PLUS'}</span></div>}
          <div className="lo">{[it.place, ago(it.created_at)].filter(Boolean).join(' · ')}</div>
        </div>
      </Link>
      <FavButton listingId={it.id} on={fav} signedIn={signedIn} />
    </div>
  );
}

export function CardGrid({ items, plans, boosted, favs, signedIn }: { items: ACardData[]; plans: Record<string, 'plus' | 'business'>; boosted: string[]; favs: string[]; signedIn: boolean }) {
  const b = new Set(boosted); const f = new Set(favs);
  return <div className="grid">{items.map((it) => <ACard key={it.id} it={it} plan={plans[it.seller_id]} boosted={b.has(it.id)} fav={f.has(it.id)} signedIn={signedIn} />)}</div>;
}
