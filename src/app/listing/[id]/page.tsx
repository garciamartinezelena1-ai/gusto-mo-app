import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { TopBar } from '@/components/TopBar';
import { Icon } from '@/components/Icon';
import { createClient } from '@/lib/supabase/server';
import { photoUrl } from '@/lib/listings';
import { levelFor } from '@/lib/levels';
import { ListingActions } from './ListingActions';
import { ContactButton } from './ContactButton';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { wasPrice } from '@/lib/mylistings';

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
  const ts = await getTranslations('sell');
  const f = await getFormatter();
  const { data: { user } } = await supabase.auth.getUser();
  const photos = ((l.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position);
  const seller = l.seller as { id: string; display_name: string | null; sold_count: number; avatar_path?: string | null };
  const sold = l.status === 'sold';
  const place = [(l.barangay as { name: string } | null)?.name, (l.town as { name: string } | null)?.name].filter(Boolean).join(', ');
  const level = levelFor(seller.sold_count);
  const { data: shop } = await supabase.from('shops').select('id,name').eq('owner_id', seller.id).maybeSingle();
  const tsh = await getTranslations('shop');
  let fav = false;
  if (user) fav = Boolean((await supabase.from('favorites').select('listing_id').eq('user_id', user.id).eq('listing_id', id).maybeSingle()).data);

  return (
    <div className="shell">
      <TopBar title={tc(l.category_id)} right={<ListingActions listingId={id} signedIn={!!user} fav={fav} title={l.title} sellerId={seller.id} sellerName={seller.display_name ?? ''} isOwner={user?.id === seller.id} />} />
      <main style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', touchAction: 'pan-x pan-y', overscrollBehaviorX: 'contain', overflowX: 'auto', scrollSnapType: 'x mandatory', background: 'var(--bg-bot)', aspectRatio: '1 / 1' }}>
          {photos.map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p.path} src={photoUrl(p.path)!} alt={l.title} style={{ flex: '0 0 100%', scrollSnapAlign: 'start', objectFit: 'cover', width: '100%', height: '100%', opacity: sold ? 0.6 : 1 }} />
          ))}
        </div>
        <div className="page">
          <span className="chip" style={{ alignSelf: 'flex-start' }}>{t(`status.${l.status}`)}</span>
          <div className="brand-font" style={{ fontSize: 28, fontWeight: 700 }}>{f.number(l.price_centavos / 100, { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 })}
            {wasPrice(l) && <s className="help" style={{ fontSize: 16, fontWeight: 400, marginLeft: 8 }}>{f.number(wasPrice(l)! / 100, { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 })}</s>}</div>
          <h1 style={{ fontSize: 20, fontWeight: 800 }}>{l.title}</h1>
          <p className="help" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="pin" size={16} />{place || l.location_text}</p>
          {sold && <p className="error" role="status">{t('soldNote')}</p>}
          {l.description && <p style={{ margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{l.description}</p>}
          <div className="card-box" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {l.condition && <span>{t('condition')}: <b>{{ brand_new: 'Brand new', like_new: 'Like new', used: 'Used' }[l.condition as string]}</b></span>}
            {l.pickup_available && <span><Icon name="check" size={16} /> {t('pickup')}</span>}
            {l.seller_delivery && <span><Icon name="check" size={16} /> {t('delivery')}</span>}
            {l.is_lot && <span><Icon name="check" size={16} /> {t('lot')}</span>}
          </div>
          <div className="card-box" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Avatar path={seller.avatar_path} name={seller.display_name} size={48} />
            <div>
            <Link href={`/u/${seller.id}`} style={{ fontWeight: 700, color: 'inherit' }}>{seller.display_name}</Link>
            <p className="help" style={{ margin: '4px 0 0' }}>{lv(level.key)} · {seller.sold_count}</p>
            {shop && <Link href={`/shop/${shop.id}`} style={{ display: 'inline-block', marginTop: 6, fontWeight: 700, color: 'var(--action)' }}>{tsh('visit', { name: shop.name })}</Link>}
            </div>
          </div>
          {user?.id === seller.id && ['available', 'reserved', 'paused'].includes(l.status) && (
            <Link href={`/listing/${id}/edit`} className="btn small" style={{ textDecoration: 'none', alignSelf: 'flex-start' }}>{ts('editListing')}</Link>)}
          {l.status === 'available' || l.status === 'reserved' ? (user?.id === seller.id ? <p className="help">{tch('ownListing')}</p> : <ContactButton listingId={id} signedIn={!!user} />) : null}
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
