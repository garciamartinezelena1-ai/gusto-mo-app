import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import cats from '@/data/categories.json';
import { createClient } from '@/lib/supabase/server';
import { photoUrl } from '@/lib/listings';
import { shopImageUrl } from '@/lib/shop';
import { Icon, type IconName } from '@/components/Icon';
import { LogoMark } from '@/components/Logo';
import { AppNav } from './AppNav';
import { AppCard } from './AppCard';
import { Mini, type HomeItem } from './_home/Mini';
import { DeliveryCard, LangPill } from './_home/Pieces';

export const dynamic = 'force-dynamic';

const SELECT = 'id,title,price_centavos,previous_price_centavos,status,category_id,created_at,seller_id,town:places!listings_town_id_fkey(name),barangay:places!listings_barangay_id_fkey(name),listing_photos(path,position)';
const TINTS = ['#E89A1C', '#1F8FB8', '#C25586', '#2F9E6B', '#7C5CD6', '#D2603A'];
const tint = (s: string) => TINTS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length];

type Row = Record<string, unknown>;
const toItem = (r: Row): HomeItem & { town: string | null } => {
  const ph = ((r.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position)[0];
  const town = (r.town as { name: string } | null)?.name ?? null;
  return { id: r.id as string, title: r.title as string, price_centavos: r.price_centavos as number, was: (r.previous_price_centavos as number | null) ?? null,
    category_id: r.category_id as string, seller_id: r.seller_id as string, town, place: (r.barangay as { name: string } | null)?.name ?? town, photo: photoUrl(ph?.path ?? null) };
};

/** App home (own design, same data as the website). Sections with no real data behind them stay hidden: nothing is made up. */
export default async function AppHome() {
  const t = await getTranslations('app');
  const tc = await getTranslations('categories');
  const supabase = await createClient().catch(() => null);
  let unread = 0; let notif = 0; let userId: string | null = null; let joined = false;
  let shops: { id: string; owner_id: string; name: string; logo_path: string | null; cover_path: string | null }[] = [];
  let recent: (HomeItem & { town: string | null })[] = [];
  let featured: HomeItem[] = []; let elNido = 0;
  let sponsor: { business_name: string; message: string | null } | null = null;
  const plans = new Map<string, 'plus' | 'business'>();
  const shopStats = new Map<string, { n: number; avg: number | null }>();
  if (supabase) {
    const user = (await supabase.auth.getUser()).data.user;
    userId = user?.id ?? null;
    const [s, inbox, n, l, wl, nido, spon, feat] = await Promise.all([
      supabase.from('shops').select('id,owner_id,name,logo_path,cover_path').order('created_at', { ascending: false }).limit(8),
      user ? supabase.rpc('my_inbox') : Promise.resolve({ data: null }),
      user ? supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null) : Promise.resolve({ count: 0 }),
      supabase.from('listings').select(SELECT).in('status', ['available', 'reserved']).order('created_at', { ascending: false }).limit(40),
      user ? supabase.from('delivery_waitlist').select('user_id').eq('user_id', user.id).maybeSingle() : Promise.resolve({ data: null }),
      supabase.from('listings').select('id,town:places!listings_town_id_fkey!inner(name)', { count: 'exact', head: true }).in('status', ['available', 'reserved']).eq('town.name', 'El Nido'),
      supabase.rpc('active_sponsor'),
      supabase.rpc('featured_listing_ids', { p_limit: 8 }),
    ]);
    shops = (s.data ?? []) as typeof shops;
    unread = ((inbox.data as { unread: number }[] | null) ?? []).reduce((a, r) => a + (r.unread ?? 0), 0);
    notif = n.count ?? 0;
    recent = ((l.data ?? []) as unknown as Row[]).map(toItem);
    joined = Boolean(wl.data);
    elNido = nido.count ?? 0;
    sponsor = ((spon.data as { business_name: string; message: string | null }[] | null) ?? [])[0] ?? null;
    const fids = ((feat.data as { listing_id: string }[] | null) ?? []).map((r) => r.listing_id);
    if (fids.length) featured = (((await supabase.from('listings').select(SELECT).in('id', fids)).data ?? []) as unknown as Row[]).map(toItem);
    const owners = [...new Set([...shops.map((x) => x.owner_id), ...recent.map((x) => x.seller_id)])];
    if (owners.length) {
      const [pl, own, rv] = await Promise.all([
        supabase.rpc('seller_plans', { p_users: owners }),
        shops.length ? supabase.from('listings').select('seller_id').in('seller_id', shops.map((x) => x.owner_id)).in('status', ['available', 'reserved']).limit(1000) : Promise.resolve({ data: [] }),
        shops.length ? supabase.from('reviews').select('subject_user_id,stars').in('subject_user_id', shops.map((x) => x.owner_id)).limit(2000) : Promise.resolve({ data: [] }),
      ]);
      for (const r of (pl.data as { user_id: string; plan: string }[] | null) ?? []) if (r.plan === 'plus' || r.plan === 'business') plans.set(r.user_id, r.plan);
      for (const sh of shops) {
        const n2 = ((own.data ?? []) as { seller_id: string }[]).filter((x) => x.seller_id === sh.owner_id).length;
        const st = ((rv.data ?? []) as { subject_user_id: string; stars: number }[]).filter((x) => x.subject_user_id === sh.owner_id);
        shopStats.set(sh.id, { n: n2, avg: st.length ? Math.round((st.reduce((a, x) => a + x.stars, 0) / st.length) * 10) / 10 : null });
      }
    }
  }
  const deals = recent.filter((i) => i.was && i.was > i.price_centavos).slice(0, 8);
  const near = recent.filter((i) => i.town === 'El Nido').slice(0, 8);
  const grid = recent.slice(0, 12);

  return (
    <>
      <div className="view scroll">
        <div className="gm-hero" style={{ background: 'linear-gradient(170deg,#00C2A8,#00957F)', padding: '18px 16px 22px', color: '#fff', borderRadius: '0 0 28px 28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <LogoMark size={34} light /><span className="disp" style={{ fontSize: 24, flex: 1 }}>Gusto Mo</span>
            <LangPill />
            <Link className="ib" style={{ color: '#fff' }} href="/app/notifications" aria-label={t('notifications')}><Icon name="bell" size={22} />{notif > 0 && <span className="dot" />}</Link>
          </div>
          <span style={{ background: 'rgba(255,255,255,.18)', color: '#fff', borderRadius: 999, height: 36, padding: '0 12px', display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, marginBottom: 12 }}><Icon name="pin" size={16} /> El Nido · Port Barton</span>
          <p className="gm-hello">{t('helloA')} <em>{t('helloEm')}</em> {t('helloB')}</p>
          <form className="search" action="/app/search" method="get" role="search">
            <label htmlFor="hq" className="sr">{t('search')}</label>
            <Icon name="search" size={20} />
            <input id="hq" name="q" type="search" maxLength={60} placeholder={t('searchPh')} autoComplete="off" style={{ background: '#fff', borderColor: '#fff' }} />
          </form>
        </div>

        <div className="row" style={{ marginTop: 16 }}>
          <Link className="chip" style={{ height: 42 }} href="/app/me/favorites"><Icon name="heart" size={18} />{t('favorites')}</Link>
          <Link className="chip" style={{ height: 42 }} href="/app/map"><Icon name="pin" size={18} />{t('map')}</Link>
          <Link className="chip" style={{ height: 42 }} href="/app/inbox"><Icon name="chat" size={18} />{t('messages')}</Link>
        </div>

        <h3 className="sec disp">{t('categories')} <Link href="/app/search" style={{ color: 'var(--b)', fontWeight: 700, fontSize: 13 }}>{t('shopsAll')}</Link></h3>
        <div className="row" style={{ gap: 14 }}>
          {cats.map((c) => (
            <Link key={c.id} href={`/app/search?cat=${c.id}`} className="cat" style={{ flex: '0 0 auto', minWidth: 68 }}>
              <span className="i" style={{ background: `linear-gradient(140deg,${c.color},${c.color2})` }}><Icon name={c.icon as IconName} size={28} stroke={1.8} /></span>
              {tc(c.id)}
            </Link>
          ))}
        </div>

        <h3 className="sec disp">{t('shops')}</h3>
        {shops.length === 0 ? <div className="empty" style={{ padding: '8px 16px' }}>{t('shopsEmpty')}</div> : (
          <div className="row">
            {shops.map((s) => {
              const logo = shopImageUrl(s.logo_path); const cover = shopImageUrl(s.cover_path); const col = tint(s.name);
              const st = shopStats.get(s.id);
              return (
                <Link key={s.id} href={`/app/shop/${s.id}`} style={{ width: 200, flexShrink: 0, background: '#fff', borderRadius: 18, overflow: 'hidden', border: '1px solid var(--line)', display: 'block' }}>
                  <div style={{ height: 64, background: cover ? `url(${cover}) center/cover` : `linear-gradient(120deg,${col},#1F2D2A)` }} />
                  <div style={{ padding: '0 12px 12px', marginTop: -22, display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <span className="av" style={{ width: 44, height: 44, border: '3px solid #fff', background: logo ? `url(${logo}) center/cover` : col, color: '#fff' }}>{logo ? '' : (s.name.trim()[0] ?? '?').toUpperCase()}</span>
                    <b style={{ fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.name}</b>
                    <span className="muted" style={{ fontSize: 11 }}>{st?.avg ? `${t('shopRating', { avg: st.avg })} · ` : ''}{t('shopProducts', { n: st?.n ?? 0 })}</span>
                    <span><span className="bzb">BUSINESS</span></span>
                  </div>
                </Link>
              );
            })}
          </div>)}

        <Link href="/app/map" style={{ margin: '14px 16px 0', border: '1px solid var(--line)', background: '#fff', borderRadius: 22, display: 'flex', alignItems: 'stretch', overflow: 'hidden', color: 'var(--t)' }}>
          <span aria-hidden style={{ width: 84, minHeight: 92, background: 'linear-gradient(180deg,#3D7FC2,#1A4479)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}><Icon name="pin" size={34} /></span>
          <span style={{ padding: '12px 14px', flex: 1, display: 'flex', flexDirection: 'column', gap: 3, justifyContent: 'center' }}>
            <b className="disp" style={{ fontSize: 16 }}>{t('mapTitle')}</b>
            <span className="muted" style={{ fontSize: 12 }}>{t('mapSub')}</span>
            <span style={{ fontSize: 12, color: 'var(--b)', fontWeight: 700 }}>{t('mapCount', { n: elNido })}</span>
          </span>
        </Link>

        {sponsor && (
          <div style={{ margin: '22px 16px 0', borderRadius: 22, overflow: 'hidden', background: 'linear-gradient(120deg,#1F8FB8,#1F2D2A)', color: '#fff', padding: 16, display: 'flex', flexDirection: 'column', gap: 6 }} data-testid="sponsor">
            <span className="spn" style={{ alignSelf: 'flex-start', background: 'rgba(255,255,255,.2)', color: '#fff' }}>{t('sponsored')}</span>
            <b className="disp" style={{ fontSize: 19 }}>{sponsor.business_name}</b>
            {sponsor.message && <span style={{ fontSize: 12, color: '#E6FBF7' }}>{sponsor.message}</span>}
          </div>)}

        {featured.length > 0 && (<>
          <h3 className="sec disp">{t('featured')} <span className="spn">{t('boosted')}</span></h3>
          <div className="row">{featured.map((it) => <Mini key={it.id} it={it} badge={t('boosted').toUpperCase()} />)}</div>
        </>)}

        {near.length > 0 && (<>
          <h3 className="sec disp">{t('nearYou')} <Link href="/app/search?town=El%20Nido" style={{ color: 'var(--b)', fontWeight: 700, fontSize: 13 }}>{t('shopsAll')}</Link></h3>
          <div className="row">{near.map((it) => <Mini key={it.id} it={it} />)}</div>
        </>)}

        {deals.length > 0 && (<>
          <h3 className="sec disp">{t('deals')}</h3>
          <div className="row">{deals.map((it) => <Mini key={it.id} it={it} />)}</div>
        </>)}

        <h3 className="sec disp">{t('recentAdded')} <Link href="/app/search" style={{ color: 'var(--b)', fontWeight: 700, fontSize: 13 }}>{t('shopsAll')}</Link></h3>
        {grid.length === 0 ? <div className="empty">{t('empty')}</div> : (
          <div className="grid">
            {grid.map((it) => (
              <AppCard key={it.id} plan={plans.get(it.seller_id) ?? null}
                it={{ id: it.id, title: it.title, price_centavos: it.price_centavos, status: 'available', category_id: it.category_id, created_at: '', was: it.was, town: it.town, place: it.place, photo: it.photo }} />
            ))}
          </div>)}

        <DeliveryCard userId={userId} joined={joined} />
      </div>
      <AppNav unread={unread} labels={{ home: t('navHome'), search: t('navSearch'), sell: t('navSell'), chat: t('navChat'), me: t('navMe') }} />
    </>
  );
}
