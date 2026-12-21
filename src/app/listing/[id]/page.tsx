import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { PgShell } from '@/components/proto/PgShell';
import { PgCard } from '@/components/proto/PgCards';
import { PgGallery } from './PgGallery';
import cats from '@/data/categories.json';
import { fetchListings } from '@/lib/listings';
import type { IconName } from '@/components/Icon';
import { Icon } from '@/components/Icon';
import { createClient } from '@/lib/supabase/server';
import { photoUrl } from '@/lib/listings';
import { levelFor } from '@/lib/levels';
import { ListingActions } from './ListingActions';
import { RemoveListing } from './RemoveListing';
import { ContactButton } from './ContactButton';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { wasPrice } from '@/lib/mylistings';
import { ratingSummary } from '@/lib/profile';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !process.env.NEXT_PUBLIC_SUPABASE_URL) return {};
  const supabase = await createClient();
  const { data: l } = await supabase.from('listings').select('title,description,price_centavos,listing_photos(path,position)').eq('id', id).maybeSingle();
  if (!l) return {};
  const first = ((l.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position)[0];
  const img = photoUrl(first?.path ?? null);
  const price = `₱${Math.round(l.price_centavos / 100).toLocaleString('en-US')}`;
  return { title: `${l.title} · ${price}`, description: l.description?.slice(0, 160) ?? undefined, openGraph: { title: `${l.title} · ${price}`, images: img ? [img] : undefined } };
}

export default async function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const supabase = await createClient();
  const { data: l } = await supabase.from('listings')
    .select('*, town:places!listings_town_id_fkey(name), barangay:places!listings_barangay_id_fkey(name), listing_photos(path,position), seller:profiles!listings_seller_id_fkey(id,display_name,sold_count,avatar_path)')
    .eq('id', id).maybeSingle();
  if (!l) notFound();
  const t = await getTranslations('listing');
  const lv = await getTranslations('levels');
  const tc = await getTranslations('categories');
  const tch = await getTranslations('chat');
  const f = await getFormatter();
  const { data: { user } } = await supabase.auth.getUser();
  const photos = ((l.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position);
  const seller = l.seller as { id: string; display_name: string | null; sold_count: number; avatar_path?: string | null };
  const sold = l.status === 'sold';
  const place = [(l.barangay as { name: string } | null)?.name, (l.town as { name: string } | null)?.name].filter(Boolean).join(', ');
  const level = levelFor(seller.sold_count);
  const { data: shop } = await supabase.from('shops').select('id,name').eq('owner_id', seller.id).maybeSingle();
  const tsh = await getTranslations('shop');
  const tprof = await getTranslations('profile');
  const { data: rv } = await supabase.from('reviews').select('stars').eq('subject_user_id', seller.id).limit(200);
  const rating = ratingSummary((rv ?? []).map((r) => ({ stars: r.stars as number })));
  const tp = await getTranslations('pgs');
  const tcond = await getTranslations('sell');
  const cat = cats.find((c) => c.id === l.category_id);
  const similar = (await fetchListings({ cat: l.category_id, limit: 8 })).items.filter((i) => i.id !== id).slice(0, 5);
  let fav = false;
  if (user) fav = Boolean((await supabase.from('favorites').select('listing_id').eq('user_id', user.id).eq('listing_id', id).maybeSingle()).data);

  const price = (n: number) => f.number(n / 100, { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });
  const was = wasPrice(l);
  const isOwner = user?.id === seller.id;
  const stClass = l.status === 'available' ? 'ok' : l.status === 'sold' ? 'bad' : 'wait';
  return (
    <PgShell activeCat={l.category_id}>
      <div className="wrap">
        <div className="pdp">
          <div>
            <PgGallery photos={photos.map((p) => photoUrl(p.path)!).filter(Boolean)} title={l.title} icon={(cat?.icon ?? 'box') as IconName} dim={sold} />
            {l.description && <div className="box" style={{ marginTop: 22 }}><h3 style={{ fontSize: 18, marginBottom: 8 }}>{tp('desc')}</h3><p style={{ margin: 0, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{l.description}</p></div>}
          </div>
          <div style={{ position: 'sticky', top: 140, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Link className="chip" href={`/search?cat=${l.category_id}`} style={{ textDecoration: 'none' }}>{cat && <Icon name={cat.icon as IconName} size={16} />}{tc(l.category_id)}</Link>
              <span className={`st ${stClass}`}>{t(`status.${l.status}`)}</span>
            </div>
            <h1 style={{ fontSize: 32, lineHeight: 1.1 }}>{l.title}</h1>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
              <b className="disp" style={{ fontSize: 42 }}>{price(l.price_centavos)}</b>
              {was && <><s className="muted" style={{ fontSize: 18 }}>{price(was)}</s><span className="st bad">−{Math.round((1 - l.price_centavos / was) * 100)}%</span></>}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {l.condition && <span className="chip">{tcond(l.condition as string)}</span>}
              <span className="chip"><Icon name="pin" size={16} />{place || l.location_text}</span>
              {l.pickup_available && <span className="chip"><Icon name="hand" size={16} />{t('pickup')}</span>}
              {l.seller_delivery && <span className="chip"><Icon name="truck" size={16} />{t('delivery')}</span>}
              {l.is_lot && <span className="chip"><Icon name="box" size={16} />{t('lot')}</span>}
            </div>
            {sold && <p className="error" role="status">{t('soldNote')}</p>}
            {isOwner ? (
              <div className="box"><b>{tp('yourListing')}</b>
                {['available', 'reserved', 'paused'].includes(l.status) && <div style={{ marginTop: 12 }}><Link href={`/listing/${id}/edit`} className="btn" style={{ textDecoration: 'none' }}>{tp('edit')}</Link></div>}
                {['available', 'reserved', 'paused'].includes(l.status) && <RemoveListing listingId={id} />}
                <p className="muted" style={{ margin: '10px 0 0', fontSize: 14 }}>{tch('ownListing')}</p>
              </div>
            ) : (
              <div className="pdp-actions" style={{ display: 'flex', gap: 10 }}>
                {l.status === 'available' || l.status === 'reserved' ? <ContactButton listingId={id} signedIn={!!user} /> : <button className="btn" style={{ flex: 1 }} disabled>{t('status.sold')}</button>}
                <ListingActions listingId={id} signedIn={!!user} fav={fav} title={l.title} sellerId={seller.id} sellerName={seller.display_name ?? ''} isOwner={false} />
              </div>
            )}
            {!isOwner && (l.status === 'available' || l.status === 'reserved') && <p className="muted" style={{ margin: 0, fontSize: 13 }}>{tch('howItWorks')}</p>}
            {isOwner && l.flagged && <p className="error" role="status" data-testid="flagged-note" style={{ margin: 0 }}>{t('flaggedNote')}</p>}
            {isOwner && <div style={{ display: 'flex', gap: 10 }}><ListingActions listingId={id} signedIn={!!user} fav={fav} title={l.title} sellerId={seller.id} sellerName={seller.display_name ?? ''} isOwner /></div>}
            <div className="box" style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              <Avatar path={seller.avatar_path} name={seller.display_name} size={54} />
              <span style={{ flex: 1 }}>
                <Link href={`/u/${seller.id}`} style={{ fontWeight: 700, fontSize: 16, color: 'inherit', textDecoration: 'none' }}>{seller.display_name}</Link>
                <br /><span className="muted" style={{ fontSize: 13 }}>{lv(level.key)} · {seller.sold_count} · {rating ? tprof('rating', { avg: rating.average, n: rating.count }) : tp('noReviews')}</span>
                {shop && <><br /><Link href={`/shop/${shop.id}`} style={{ fontWeight: 700, color: 'var(--b)', textDecoration: 'none', fontSize: 14 }}>{tsh('visit', { name: shop.name })}</Link></>}
              </span>
            </div>
            {!isOwner && <div style={{ display: 'flex', gap: 10, fontSize: 13, color: 'var(--warn)', background: 'var(--warn-l)', padding: '12px 14px', borderRadius: 14 }}><Icon name="shield" size={18} /><span>{tp('meet')}</span></div>}
          </div>
        </div>
        {similar.length > 0 && <><div className="sec"><h2>{tp('similar')}</h2></div><div className="grid">{await Promise.all(similar.map((it, i) => <PgCard key={it.id} it={it} si={i} />))}</div></>}
      </div>
    </PgShell>
  );
}
