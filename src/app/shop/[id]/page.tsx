import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { TopBar } from '@/components/TopBar';
import { Icon } from '@/components/Icon';
import { ListingGrid } from '@/components/ListingGrid';
import { createClient } from '@/lib/supabase/server';
import { photoUrl, type ListingCard } from '@/lib/listings';
import { isUuid, shopImageUrl } from '@/lib/shop';
import { FollowButton } from './FollowButton';

export default async function ShopPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id) || !process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const supabase = await createClient();
  const { data: s } = await supabase.from('shops')
    .select('id,owner_id,name,description,location_text,opening_hours,contact,logo_path,cover_path,town:places!shops_town_id_fkey(name)').eq('id', id).maybeSingle();
  if (!s) notFound();
  const t = await getTranslations('shop');
  const { data: { user } } = await supabase.auth.getUser();
  const [{ data: ls }, fol, { count }] = await Promise.all([
    supabase.from('listings').select('id,title,price_centavos,previous_price_centavos,status,category_id,created_at,town:places!listings_town_id_fkey(name),listing_photos(path,position)')
      .eq('seller_id', s.owner_id).in('status', ['available', 'reserved']).order('created_at', { ascending: false }).limit(60),
    user ? supabase.from('shop_follows').select('shop_id').eq('shop_id', id).eq('user_id', user.id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from('shop_follows').select('user_id', { count: 'exact', head: true }).eq('shop_id', id),
  ]);
  const items: ListingCard[] = (ls ?? []).map((r) => {
    const ph = ((r.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position)[0];
    return { id: r.id, title: r.title, price_centavos: r.price_centavos, status: r.status, category_id: r.category_id, created_at: r.created_at,
      was: (r.previous_price_centavos as number | null) ?? null, town: (r.town as unknown as { name: string } | null)?.name ?? null, photo: photoUrl(ph?.path ?? null) };
  });
  const town = (s.town as unknown as { name: string } | null)?.name;
  const cover = shopImageUrl(s.cover_path); const logo = shopImageUrl(s.logo_path);
  const mine = user?.id === s.owner_id;
  return (
    <div className="shell wide">
      <TopBar title={s.name} />
      <main className="page" style={{ gap: 24 }}>
        <section className="card-box shop-head" data-testid="shop-head" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="shop-cover" style={cover ? { backgroundImage: `url(${cover})` } : undefined} />
          <div className="shop-info">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logo ? <img src={logo} alt="" className="shop-logo" /> : <span className="shop-logo"><Icon name="user" size={28} /></span>}
            <div style={{ flex: 1, minWidth: 0 }}>
              <h1 className="brand-font" style={{ fontSize: 24 }}>{s.name}</h1>
              <p className="help" style={{ margin: '2px 0 0' }}>{[town, s.location_text].filter(Boolean).join(' · ')}{count ? ` · ${t('followers', { n: count })}` : ''}</p>
            </div>
            {mine ? <Link href="/shop/edit" className="btn small" style={{ textDecoration: 'none' }}>{t('edit')}</Link>
              : <FollowButton shopId={id} userId={user?.id ?? null} following={Boolean(fol.data)} />}
          </div>
          {(s.description || s.opening_hours || s.contact) && (
            <div className="shop-details">
              {s.description && <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{s.description}</p>}
              {s.opening_hours && <p className="help" style={{ margin: 0 }}><b>{t('hours')}:</b> {s.opening_hours}</p>}
              {s.contact && <p className="help" style={{ margin: 0 }}><b>{t('contact')}:</b> {s.contact}</p>}
            </div>)}
        </section>
        <section aria-labelledby="sl">
          <h2 id="sl" className="sec-h">{t('listings', { n: items.length })}</h2>
          {items.length ? <ListingGrid items={items} /> : <p className="help">{t('noListings')}</p>}
        </section>
        <p className="help"><Link href={`/u/${s.owner_id}`} style={{ color: 'inherit', fontWeight: 700 }}>{t('seller')}</Link></p>
      </main>
      <BottomNav />
    </div>
  );
}
