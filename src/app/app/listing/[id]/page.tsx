import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import cats from '@/data/categories.json';
import { Icon, type IconName } from '@/components/Icon';
import { Av } from '../../_a/Av';
import { createClient } from '@/lib/supabase/server';
import { photoUrl } from '@/lib/listings';
import { levelFor } from '@/lib/levels';
import { wasPrice } from '@/lib/mylistings';
import { CardGrid } from '../../_a/ACard';
import { LEVEL_ICON, VerifiedMark, XIcon } from '../../_a/icons';
import { CARD_SELECT, boostedSet, favsOf, plansOf, toCard, type Db } from '../../_a/data';
import { ago } from '../../_a/util';
import { AppActions, AskPrice, ReportRow } from './AppActions';
import { Gallery } from './Gallery';
import '../../_a/a.css';

import { PageTitle } from '../../_a/PageTitle';
export const dynamic = 'force-dynamic';

export default async function AppListing({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const supabase = (await createClient()) as Db;
  const { data: l } = await supabase.from('listings')
    .select('*, town:places!listings_town_id_fkey(name), barangay:places!listings_barangay_id_fkey(name), listing_photos(path,position), seller:profiles!listings_seller_id_fkey(id,display_name,sold_count,avatar_path)')
    .eq('id', id).maybeSingle();
  if (!l) notFound();
  const t = await getTranslations('listing');
  const ta = await getTranslations('appSearch');
  const tc = await getTranslations('categories');
  const tp = await getTranslations('pgs');
  const tprof = await getTranslations('profile');
  const tsh = await getTranslations('shop');
  const tcond = await getTranslations('sell');
  const f = await getFormatter();
  const { data: { user } } = await supabase.auth.getUser();
  const photos = ((l.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position).map((p) => photoUrl(p.path)!).filter(Boolean);
  const seller = l.seller as { id: string; display_name: string | null; sold_count: number; avatar_path?: string | null } | null;
  if (!seller) notFound(); // the seller's profile is gone: there is nothing to contact
  const town = (l.town as { name: string } | null)?.name ?? null;
  const place = [(l.barangay as { name: string } | null)?.name, town].filter(Boolean).join(', ');
  const level = levelFor(seller.sold_count);
  const cat = cats.find((c) => c.id === l.category_id);
  const [{ data: shop }, { data: rv }, sim, plans, boosted] = await Promise.all([
    supabase.from('shops').select('id,name').eq('owner_id', seller.id).maybeSingle(),
    supabase.from('reviews').select('stars').eq('subject_user_id', seller.id).limit(500),
    supabase.from('listings').select(CARD_SELECT).eq('category_id', l.category_id).in('status', ['available', 'reserved']).neq('id', id).order('created_at', { ascending: false }).limit(6),
    plansOf(supabase, [seller.id]),
    boostedSet(supabase),
  ]);
  const stars = ((rv ?? []) as { stars: number }[]).map((r) => r.stars);
  const avg = stars.length ? Math.round((stars.reduce((a, b) => a + b, 0) / stars.length) * 10) / 10 : null;
  const similar = ((sim.data ?? []) as unknown as Record<string, unknown>[]).map(toCard).filter((i) => i.id !== id);
  const [simPlans, favs] = await Promise.all([plansOf(supabase, similar.map((s) => s.seller_id)), favsOf(supabase, user?.id ?? null, [id, ...similar.map((s) => s.id)])]);
  const was = wasPrice(l);
  const isOwner = user?.id === seller.id;
  const open = l.status === 'available' || l.status === 'reserved';
  const price = (n: number) => `₱${f.number(n / 100, { maximumFractionDigits: 0 })}`;
  const sellerPlan = plans.get(seller.id);
  const mapHref = `/app/map?cat=${l.category_id}${town ? `&town=${encodeURIComponent(town)}` : ''}`;
  const statusCls = l.status === 'available' ? 'paid' : l.status === 'reserved' ? 'pending' : 'failed';

  return (
    <>
      <div className="view" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}><PageTitle title={l.title} />
        <div className="scroll" style={{ paddingBottom: 0 }}>
          <Gallery listingId={id} photos={photos} title={l.title} sold={l.status === 'sold'} art={cat ? { icon: cat.icon as IconName, c1: cat.color, c2: cat.color2 } : null} fav={favs.has(id)} signedIn={!!user} showFav={!isOwner} />
          <div className="a-sheetbody">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div className="disp" style={{ fontSize: 32 }}>{price(l.price_centavos)}</div>
              {was && <s className="muted" style={{ fontSize: 15 }}>{price(was)}</s>}
              <span className={`stt ${statusCls}`} style={{ marginLeft: 'auto' }}>{t.has(`status.${l.status}`) ? t(`status.${l.status}`) : l.status}</span>
            </div>
            {!isOwner && open && <AskPrice listingId={id} signedIn={!!user} />}
            <h1 style={{ margin: 0, fontSize: 20 }}>{l.title}</h1>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {cat && <Link className="chip" href={`/app/search?cat=${l.category_id}`}><Icon name={cat.icon as IconName} size={16} />{tc(l.category_id)}</Link>}
              {l.condition && <span className="chip">{tcond(l.condition as string)}</span>}
              <span className="chip"><Icon name="pin" size={16} />{place || l.location_text}</span>
              {town && <Link className="chip sel" href={mapHref}><Icon name="pin" size={16} />{ta('onMap')}</Link>}
              {ago(l.created_at) && <span className="chip"><Icon name="clock" size={16} />{ago(l.created_at)}</span>}
            </div>
            {(l.pickup_available || l.seller_delivery) && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {l.pickup_available && <span className="chip"><Icon name="pin" size={16} />{ta('pickup')}</span>}
                {l.seller_delivery && <span className="chip"><Icon name="truck" size={16} />{t('delivery')}</span>}
              </div>)}
            {l.status === 'sold' && <p className="error" role="status" style={{ margin: 0 }}>{t('soldNote')}</p>}
            {isOwner && l.flagged && <p className="error" role="status" data-testid="flagged-note" style={{ margin: 0 }}>{t('flaggedNote')}</p>}
            {l.description && <div className="box"><b style={{ fontSize: 14 }}>{tp('desc')}</b><p style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.55, color: '#3E504C', whiteSpace: 'pre-wrap' }}>{l.description}</p></div>}
            <Link href={`/app/u/${seller.id}`} className="box" style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'var(--t)' }}>
              <Av path={seller.avatar_path} name={seller.display_name} size={48} seed={seller.id} />
              <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <b>{seller.display_name} <span className="a-lvl"><XIcon name={LEVEL_ICON[level.key]} size={10} stroke={2.2} />{ta(`lvl_${level.key}`)}</span>{sellerPlan && <> <span className={sellerPlan === 'business' ? 'bzb' : 'plb'}>{sellerPlan === 'business' ? 'BUSINESS' : '★ PLUS'}</span></>} <VerifiedMark label={ta('verifiedEmail')} /></b>
                <span className="muted" style={{ fontSize: 12 }}><Icon name="star" size={14} /> {avg ? `${avg} (${stars.length})` : tp('noReviews')} · {tprof('sold', { n: seller.sold_count })}</span>
              </span>
              <Icon name="next" size={18} />
            </Link>
            {stars.length > 0 && <Link className="a-link" href={`/app/u/${seller.id}?tab=reviews`}><Icon name="star" size={18} />{ta('seeReviews', { n: stars.length })}</Link>}
            {shop && <Link href={`/app/shop/${shop.id}`} className="btn ghost">{tsh('visit', { name: shop.name })}</Link>}
            <div className="box" style={{ display: 'flex', alignItems: 'center', gap: 12, borderStyle: 'dashed', borderColor: '#9FC9C0' }}>
              <Icon name="truck" size={24} />
              <span style={{ flex: 1, fontSize: 14 }}><b>{ta('delivery')}</b><br /><span className="muted" style={{ fontSize: 12 }}>{ta('deliveryNote')}</span></span>
              <span className="soon">{ta('soon')}</span>
            </div>
            {!isOwner && <div className="box" style={{ display: 'flex', gap: 10, background: '#FFF6E5', borderColor: '#F5DFB0', color: '#6B4A00', fontSize: 13 }}><Icon name="shield" size={20} /><span>{tp('meet')}</span></div>}
            {!isOwner && open && <p className="muted" style={{ margin: '4px 0 0', fontSize: 12 }}>{(await getTranslations('chat'))('howItWorks')}</p>}
            {!isOwner && <ReportRow listingId={id} sellerId={seller.id} sellerName={seller.display_name ?? ''} label={ta('reportListing')} />}
          </div>
          {similar.length > 0 && <><h3 className="sec disp">{tp('similar')}</h3><CardGrid items={similar} plans={Object.fromEntries(simPlans)} boosted={[...boosted]} favs={[...favs]} signedIn={!!user} /></>}
          <div style={{ height: 110 }} />
        </div>
        {isOwner
          ? <div className="a-bottom" style={{ alignItems: 'center' }}><b style={{ flex: 1 }}>{tp('yourListing')}</b>{['available', 'reserved', 'paused'].includes(l.status) && <Link href={`/app/listing/${id}/edit`} className="btn" style={{ width: 'auto', padding: '0 18px' }}>{tp('edit')}</Link>}</div>
          : <AppActions listingId={id} signedIn={!!user} canContact={open} soldLabel={t.has(`status.${l.status}`) ? t(`status.${l.status}`) : t('status.sold')} />}
      </div>
    </>
  );
}
