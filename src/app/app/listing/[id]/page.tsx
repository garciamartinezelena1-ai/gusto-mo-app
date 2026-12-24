import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import cats from '@/data/categories.json';
import { Icon, type IconName } from '@/components/Icon';
import { Avatar } from '@/components/Avatar';
import { createClient } from '@/lib/supabase/server';
import { photoUrl, fetchListings } from '@/lib/listings';
import { levelFor } from '@/lib/levels';
import { wasPrice } from '@/lib/mylistings';
import { ratingSummary } from '@/lib/profile';
import { TopBar } from '../../TopBar';
import { AppCard, appPrice } from '../../AppCard';
import { AppActions } from './AppActions';

export const dynamic = 'force-dynamic';

export default async function AppListing({ params }: { params: Promise<{ id: string }> }) {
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
  const tp = await getTranslations('pgs');
  const tprof = await getTranslations('profile');
  const tsh = await getTranslations('shop');
  const tcond = await getTranslations('sell');
  const tch = await getTranslations('chat');
  const { data: { user } } = await supabase.auth.getUser();
  const photos = ((l.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position).map((p) => photoUrl(p.path)!).filter(Boolean);
  const seller = l.seller as { id: string; display_name: string | null; sold_count: number; avatar_path?: string | null };
  const place = [(l.barangay as { name: string } | null)?.name, (l.town as { name: string } | null)?.name].filter(Boolean).join(', ');
  const level = levelFor(seller.sold_count);
  const cat = cats.find((c) => c.id === l.category_id);
  const [{ data: shop }, { data: rv }, sim] = await Promise.all([
    supabase.from('shops').select('id,name').eq('owner_id', seller.id).maybeSingle(),
    supabase.from('reviews').select('stars').eq('subject_user_id', seller.id).limit(200),
    fetchListings({ cat: l.category_id, limit: 8 }),
  ]);
  const rating = ratingSummary((rv ?? []).map((r) => ({ stars: r.stars as number })));
  const similar = sim.items.filter((i) => i.id !== id).slice(0, 6);
  let fav = false;
  if (user) fav = Boolean((await supabase.from('favorites').select('listing_id').eq('user_id', user.id).eq('listing_id', id).maybeSingle()).data);
  const was = wasPrice(l);
  const isOwner = user?.id === seller.id;
  const open = l.status === 'available' || l.status === 'reserved';
  return (
    <>
      <div className="view scroll" style={{ paddingBottom: 12 }}>
        <TopBar title="" back="/app/search" />
        <div style={{ display: 'flex', overflowX: 'auto', scrollSnapType: 'x mandatory', scrollbarWidth: 'none' }}>
          {photos.length ? photos.map((u, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={u} src={u} alt={i === 0 ? l.title : ''} style={{ flex: '0 0 100%', scrollSnapAlign: 'start', height: 320, objectFit: 'cover', opacity: l.status === 'sold' ? 0.5 : 1 }} />
          )) : <div className="art" style={{ flex: '0 0 100%', height: 260, background: cat ? `linear-gradient(140deg,${cat.color},${cat.color2})` : '#DCE6E3', color: '#fff' }}>{cat && <Icon name={cat.icon as IconName} size={90} stroke={1.4} />}</div>}
        </div>
        <div style={{ padding: '18px 16px 0' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <b className="disp" style={{ fontSize: 30 }}>{appPrice(l.price_centavos)}</b>
            {was && <s className="muted" style={{ fontSize: 15 }}>{appPrice(was)}</s>}
            <span className="chip" style={{ height: 28, marginLeft: 'auto' }}>{t(`status.${l.status}`)}</span>
          </div>
          <h1 className="disp" style={{ fontSize: 22, margin: '8px 0 12px' }}>{l.title}</h1>
          <div className="row" style={{ padding: 0 }}>
            {cat && <Link className="chip" href={`/app/search?cat=${l.category_id}`}><Icon name={cat.icon as IconName} size={16} />{tc(l.category_id)}</Link>}
            {l.condition && <span className="chip">{tcond(l.condition as string)}</span>}
            <span className="chip"><Icon name="pin" size={16} />{place || l.location_text}</span>
            {l.pickup_available && <span className="chip"><Icon name="hand" size={16} />{t('pickup')}</span>}
            {l.seller_delivery && <span className="chip"><Icon name="truck" size={16} />{t('delivery')}</span>}
          </div>
          {l.status === 'sold' && <p className="error" role="status" style={{ margin: '12px 0 0' }}>{t('soldNote')}</p>}
          {isOwner && l.flagged && <p className="error" role="status" data-testid="flagged-note">{t('flaggedNote')}</p>}
          {l.description && <div className="box" style={{ marginTop: 16 }}><h3 style={{ fontSize: 16, margin: '0 0 6px' }}>{tp('desc')}</h3><p style={{ margin: 0, lineHeight: 1.55, whiteSpace: 'pre-wrap', fontSize: 14 }}>{l.description}</p></div>}
          <Link href={`/app/u/${seller.id}`} className="box" style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 12 }}>
            <Avatar path={seller.avatar_path} name={seller.display_name} size={48} />
            <span style={{ flex: 1 }}>
              <b>{seller.display_name}</b><br />
              <span className="muted" style={{ fontSize: 12 }}>{lv(level.key)} · {seller.sold_count} · {rating ? tprof('rating', { avg: rating.average, n: rating.count }) : tp('noReviews')}</span>
            </span>
            <Icon name="next" size={18} />
          </Link>
          {shop && <Link href={`/app/shop/${shop.id}`} className="btn ghost" style={{ marginTop: 10 }}>{tsh('visit', { name: shop.name })}</Link>}
          {!isOwner && <div style={{ display: 'flex', gap: 10, fontSize: 12.5, color: 'var(--warn,#8A5A00)', background: 'var(--warn-l,#FFF3D6)', padding: '12px 14px', borderRadius: 14, marginTop: 12 }}><Icon name="shield" size={18} /><span>{tp('meet')}</span></div>}
          {!isOwner && open && <p className="muted" style={{ margin: '10px 0 0', fontSize: 12 }}>{tch('howItWorks')}</p>}
        </div>
        {similar.length > 0 && <><h3 className="sec disp">{tp('similar')}</h3><div className="grid">{similar.map((it) => <AppCard key={it.id} it={it} />)}</div></>}
        {isOwner && <div style={{ padding: 16 }}><Link href={`/listing/${id}/edit`} className="btn">{tp('edit')}</Link></div>}
      </div>
      {isOwner
        ? <div style={{ padding: '10px 16px calc(10px + env(safe-area-inset-bottom,0px))', background: 'rgba(255,255,255,.92)', borderTop: '1px solid var(--line)' }}><b>{tp('yourListing')}</b></div>
        : <AppActions listingId={id} signedIn={!!user} fav={fav} title={l.title} sellerId={seller.id} sellerName={seller.display_name ?? ''} canContact={open} />}
    </>
  );
}
