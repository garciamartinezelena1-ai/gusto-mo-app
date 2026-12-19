import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { fetchListings, type ListingCard } from '@/lib/listings';
import { fetchHomeStats } from '@/lib/homestats';
import { avatarUrl } from '@/lib/profile';
import { shopImageUrl } from '@/lib/shop';
import { CategoryGrid } from './CategoryGrid';
import ISL, { PALAWAN } from '@/data/ph-islands';
import '@/app/proto.css';
import { Icon, type IconName } from '../Icon';
import { PgHeader } from './PgHeader';
import { PgFooter } from './PgFooter';
import { PgCard } from './PgCards';
import { PgRot } from './PgRot';

// Launch towns with their real coordinates. Port Barton is a barangay of San Vicente, so its listings are filed under San Vicente.
const TOWNS = [
  { db: 'El Nido', name: 'El Nido', slug: 'el-nido', lo: 119.39, la: 11.18 },
  { db: 'San Vicente', name: 'Port Barton', slug: 'port-barton', lo: 119.25, la: 10.53 },
] as const;
const prj = (lo: number, la: number): [number, number] => [(lo - 116.8) * 100, (19.2 - la) * 100];
const ago = (iso: string) => { const ms = new Date(iso).getTime(); if (!Number.isFinite(ms)) return ''; const h = Math.max(1, Math.round((Date.now() - ms) / 36e5)); return h < 24 ? `${h}h` : `${Math.round(h / 24)}d`; };
const TONES = ['#5570D8', '#00957F', '#E8704A', '#7662D6', '#1F8FB8', '#E89A1C'];

export async function ProtoHome() {
  const t = await getTranslations('pg');
  const f = await getFormatter();
  const listingsP = Promise.all([fetchListings({ limit: 40 }), fetchHomeStats()]);

  // viewer + live counters for the header; everything below runs in parallel with the listings
  let signedIn = false; let initial = '?'; let avatar: string | null = null; let unread = 0; let chatUnread = 0;
  const supabase = await createClient().catch(() => null);
  let shops: { id: string; name: string; description: string | null; logo_path: string | null; town: { name: string } | null }[] = [];
  type BizPlan = { price_centavos: number; listing_limit: number; monthly_credits: number };
  let biz = null as BizPlan | null;
  let feed: { id: string; title: string; created_at: string; town: { name: string } | null; seller: { display_name: string | null } | null }[] = [];
  if (supabase) {
    const viewerP = (async () => {
      const user = (await supabase.auth.getUser()).data.user;
      if (!user) return;
      signedIn = true;
      const [p, n, inbox] = await Promise.all([
        supabase.from('profiles').select('display_name,avatar_path').eq('id', user.id).maybeSingle(),
        supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
        supabase.rpc('my_inbox'),
      ]);
      initial = (p.data?.display_name ?? '?').trim().slice(0, 1).toUpperCase() || '?';
      avatar = avatarUrl(p.data?.avatar_path);
      unread = n.count ?? 0;
      chatUnread = ((inbox.data as { unread: number }[] | null) ?? []).reduce((a, r) => a + (r.unread ?? 0), 0);
    })();
    const [, s, fd, bp] = await Promise.all([
      viewerP,
      supabase.from('shops').select('id,name,description,logo_path,town:places!shops_town_id_fkey(name)').order('created_at', { ascending: false }).limit(8),
      supabase.from('listings').select('id,title,created_at,town:places!listings_town_id_fkey(name),seller:profiles!listings_seller_id_fkey(display_name)').in('status', ['available', 'reserved']).order('created_at', { ascending: false }).limit(10),
      supabase.from('plans').select('price_centavos,listing_limit,monthly_credits').eq('code', 'business').eq('active', true).maybeSingle(),
    ]);
    shops = (s.data ?? []) as unknown as typeof shops;
    feed = (fd.data ?? []) as unknown as typeof feed;
    biz = (bp.data as BizPlan | null) ?? null;
  }
  const [{ items }, stats] = await listingsP;

  const byTown: Record<string, number> = stats.byTown;
  const pins = TOWNS.map((x) => ({ ...x, n: byTown[x.db] ?? 0, xy: prj(x.lo, x.la) }));
  const townsWithListings = pins.filter((p) => p.n > 0).length;
  const cards = pins.filter((p) => p.n > 0).map((p) => ({ p, it: items.find((i) => i.town === p.db && i.photo) ?? items.find((i) => i.town === p.db) })).filter((x): x is { p: typeof pins[number]; it: ListingCard } => !!x.it);
  const withPhoto = items.filter((i) => i.photo).slice(0, 4);
  const deals = items.filter((i) => i.was && i.was > i.price_centavos).slice(0, 8);
  const popular = items.slice(0, 8);
  const fresh = items.slice(0, 10);
  const price = (n: number) => f.number(n / 100, { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });
  const rot = t.raw('rot') as string[]; const sug = t.raw('sug') as string[]; const kw = t.raw('kw') as string[];
  const hasStrip = withPhoto.length >= 2;
  const bandRow = [...kw, ...kw];

  return (
    <div className="pg" style={{ minHeight: '100dvh' }}>
      <PgHeader signedIn={signedIn} initial={initial} avatar={avatar} unread={unread} chatUnread={chatUnread} town="El Nido" hideSearch />
      <main id="main">
        <section className="h2o">
          <span className="blob a" /><span className="blob b" /><span className="blob c" />
          <svg className="wavebtm" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 50C160 90 320 90 520 60S900 0 1140 30 1360 70 1440 50V90H0Z" fill="currentColor" /></svg>
          <div className="wrap in">
            <div>
              <h1>
                <span className="ln"><i style={{ ['--d' as string]: 0 }}>{t('want')}</i></span>
                <span className="ln"><i style={{ ['--d' as string]: 1 }}><PgRot words={rot} />?</i></span>
                <span className="ln"><i style={{ ['--d' as string]: 2 }}>{t('line3')}</i></span>
              </h1>
              <p className="lead">{t('lead')}</p>
              <form className="bigs" action="/search" method="get" role="search">
                <label className="sr" htmlFor="hq">{t('search')}</label>
                <input id="hq" name="q" type="search" maxLength={60} placeholder={t('searchPh')} autoComplete="off" />
                <label className="sr" htmlFor="ht">{t('town')}</label>
                <select id="ht" name="town" defaultValue="">
                  <option value="">{t('anywhere')}</option>
                  {TOWNS.map((x) => <option key={x.db} value={x.db}>{x.name}</option>)}
                </select>
                <button className="btn" type="submit"><Icon name="search" size={20} />{t('search')}</button>
              </form>
              <div className="sug">{sug.map((q) => <Link key={q} href={`/search?q=${encodeURIComponent(q)}`}>{q}</Link>)}</div>
              <div className="stats">
                <div><b>{stats.total}</b><span>{t('statListings')}</span></div>
                <div><b>{shops.length}</b><span>{t('statShops')}</span></div>
                <div><b>{townsWithListings}</b><span>{t('statTowns')}</span></div>
              </div>
            </div>
            <div className="isle">
              <Link href="/map" className="isle-open"><Icon name="pin" size={16} />{t('openMap')}</Link>
              <svg viewBox="90 690 330 456" preserveAspectRatio="xMidYMid slice" role="img" aria-label={t('mapLabel')}>
                <defs>
                  <linearGradient id="landg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5FE3C8" /><stop offset="1" stopColor="#13A58C" /></linearGradient>
                  <linearGradient id="palg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFE9A8" /><stop offset=".5" stopColor="#7DF0D3" /><stop offset="1" stopColor="#1CC5A6" /></linearGradient>
                  <pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#7FD6C6" opacity=".22" /></pattern>
                  <filter id="glow" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5" /></filter>
                </defs>
                <rect x="60" y="660" width="400" height="520" fill="url(#dots)" />
                <path className="m-glow" d={ISL} filter="url(#glow)" />
                <path className="m-land" d={ISL} />
                <path className="m-pal" d={PALAWAN} />
                <path className="m-coast" d={ISL} />
                {pins.length > 1 && <path className="m-route" d={`M${pins[0].xy[0]},${pins[0].xy[1]}L${pins[1].xy[0]},${pins[1].xy[1]}`} />}
                {pins.map((p, k) => (
                  <g key={p.slug}>
                    {p.n === 0
                      ? <circle className="m-dot" cx={p.xy[0]} cy={p.xy[1]} r="3.5" />
                      : (
                        <a href={`/place/${p.slug}`} className="pin pinpop" aria-label={`${p.name}: ${t('listingsN', { n: p.n })}`} style={{ ['--k' as string]: k }}>
                          <circle className="pulse" cx={p.xy[0]} cy={p.xy[1]} r="9" fill="none" stroke="#FFD166" strokeWidth="2" />
                          <circle className="m-pin" cx={p.xy[0]} cy={p.xy[1]} r={9 + Math.min(p.n, 6) * 1.2} />
                          <text x={p.xy[0]} y={p.xy[1] + 4.5} textAnchor="middle" fontFamily="Nunito" fontWeight="900" fontSize="13" fill="#0F2830">{p.n}</text>
                        </a>)}
                    <text className="m-name" x={p.xy[0] + 18} y={p.xy[1] + 4}>{p.name}</text>
                  </g>))}
              </svg>
              {cards.map(({ p, it }, k) => (
                <Link key={it.id} href={`/listing/${it.id}`} className={`fc ${k === 2 ? 'k' : ''}`} aria-label={it.title}
                  style={{ left: `${((p.xy[0] - 90) / 330) * 100}%`, top: `${((p.xy[1] - 690) / 456) * 100 - 3}%`, animationDelay: `${0.3 + k * 0.18}s` }}>
                  <span className="th">{it.photo
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={it.photo} alt="" width={44} height={44} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    : <span style={{ display: 'block', width: '100%', height: '100%', background: '#F2F1ED' }} />}</span>
                  <span><b>{price(it.price_centavos)}</b><small>{it.title} · {p.name}</small></span>
                </Link>))}
            </div>
          </div>
        </section>

        <section className="wrap homecats" id="categories" aria-labelledby="hc-h">
          <div className="phhead"><h2 id="hc-h">{t('catsTitle')}</h2><Link href="/categories" className="seeall">{t('seeAll')}</Link></div>
          <CategoryGrid twoRows />
        </section>

        <div className="wrap">
          <section className="biz" id="negocios" aria-labelledby="biz-h">
            <div className="biz-in">
              <div className="biz-copy">
                <span className="biz-eyebrow"><Icon name="store" size={16} />{t('bizEyebrow')}</span>
                <h2 id="biz-h">{t('bizTitle')}</h2>
                <p>{t('bizText')}</p>
                <ul className="biz-list">
                  <li><Icon name="check" size={18} />{t('bizB1')}</li>
                  {biz && <li><Icon name="check" size={18} />{t('bizB2', { n: biz.listing_limit })}</li>}
                  {biz && biz.monthly_credits > 0 && <li><Icon name="check" size={18} />{t('bizB3', { n: biz.monthly_credits })}</li>}
                  <li><Icon name="check" size={18} />{t('bizB4')}</li>
                </ul>
                <div className="biz-cta">
                  <Link className="btn" href="/shop/new">{t('bizOpen')}</Link>
                  <Link className="btn ghost" href="/plans">{t('bizPlans')}</Link>
                </div>
                {biz && <small>{t('bizFrom', { price: price(biz.price_centavos) })}</small>}
              </div>
              <div className="biz-shops">
                {shops.length > 0 ? (
                  <>
                    <h3>{t('bizShops')}</h3>
                    <div className="biz-grid">
                      {shops.slice(0, 4).map((sh, i) => (
                        <Link key={sh.id} href={`/shop/${sh.id}`} className="biz-shop">
                          {sh.logo_path
                            // eslint-disable-next-line @next/next/no-img-element
                            ? <img src={shopImageUrl(sh.logo_path)!} alt="" className="av" width={52} height={52} style={{ width: 52, height: 52, objectFit: 'cover' }} />
                            : <span className="av" style={{ width: 52, height: 52, background: TONES[i % TONES.length] }}>{sh.name.slice(0, 1).toUpperCase()}</span>}
                          <b>{sh.name}</b>
                          {sh.description && <span>{sh.description.slice(0, 70)}</span>}
                          {sh.town?.name && <em>{sh.town.name === 'San Vicente' ? 'Port Barton' : sh.town.name}</em>}
                        </Link>))}
                    </div>
                  </>
                ) : (
                  <div className="biz-empty">
                    <Icon name="store" size={40} stroke={1.5} />
                    <b>{t('bizFirst')}</b>
                    <span>{t('bizFirstText')}</span>
                  </div>)}
              </div>
            </div>
          </section>
        </div>

        <div className="kband" aria-hidden="true"><div className="kbt">{bandRow.map((w, i) => <b key={i} className="kw"><em>{w}</em><i /></b>)}</div></div>

        <div className="wrap">
          {hasStrip && (
            <>
              <div className="phhead"><h2>{t('phTitle')}</h2><p>{t('phSub')}</p></div>
              <div className="phstrip">
                {withPhoto.map((it) => (
                  <figure key={it.id}>
                    <Link href={`/listing/${it.id}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={it.photo!} alt={it.title} loading="lazy" />
                    </Link>
                    <figcaption><span><b>{it.title}</b>{it.town}</span></figcaption>
                  </figure>))}
              </div>
            </>)}
          {feed.length > 0 && (
            <div className="tkw" aria-label={t('activity')} style={{ marginTop: 32 }}>
              <span className="tkl"><i />{t('activity')}</span>
              <div className="tkm"><div className="tkt">
                {[0, 1].map((rep) => feed.map((e, i) => (
                  <Link key={`${rep}-${e.id}`} href={`/listing/${e.id}`} className="tk" aria-hidden={rep === 1 || undefined} tabIndex={rep === 1 ? -1 : undefined}>
                    <span className="av" style={{ width: 26, height: 26, fontSize: 11, background: TONES[i % TONES.length] }}>{(e.seller?.display_name ?? '?').slice(0, 1).toUpperCase()}</span>
                    <b>{e.seller?.display_name ?? '—'}</b> {t('posted')} <b>{e.title}</b> {t('inTown')} {e.town?.name === 'San Vicente' ? 'Port Barton' : e.town?.name}{ago(e.created_at) && <> · <span className="muted">{ago(e.created_at)}</span></>}
                  </Link>)))}
              </div></div>
            </div>)}



          {popular.length > 0 && (
            <>
              <div className="sec rv in"><h2>{t('popular')}</h2><Link href="/search">{t('seeAll')}</Link></div>
              <div className="row">{await Promise.all(popular.map(async (it, i) => <div key={it.id} style={{ width: 220 }}><PgCard it={it} si={i} /></div>))}</div>
            </>)}
          {deals.length > 0 && (
            <>
              <div className="sec rv in"><h2>{t('deals')}</h2></div>
              <div className="row">{await Promise.all(deals.map(async (it, i) => <div key={it.id} style={{ width: 220 }}><PgCard it={it} si={i} /></div>))}</div>
            </>)}
          {fresh.length > 0 && (
            <>
              <div className="sec rv in"><h2>{t('fresh')}</h2><Link href="/search">{t('seeAll')}</Link></div>
              <div className="grid">{await Promise.all(fresh.map(async (it, i) => <PgCard key={it.id} it={it} si={i} />))}</div>
            </>)}

          {pins.some((p) => p.n > 0) && (
            <>
              <div className="sec rv in"><h2>{t('explore')}</h2></div>
              <div className="cities">
                {pins.filter((p) => p.n > 0).map((p) => (
                  <Link key={p.slug} href={`/place/${p.slug}`} className="cty rv in">
                    <svg viewBox="20 20 980 1360" aria-hidden="true">
                      <path d={ISL} fill="#E3EFEC" />
                      <circle cx={p.xy[0]} cy={p.xy[1]} r="46" fill="#00A58F" opacity=".18" /><circle cx={p.xy[0]} cy={p.xy[1]} r="20" fill="#00A58F" stroke="#fff" strokeWidth="7" />
                    </svg>
                    <span><b>{p.name}</b><small>{t('listingsN', { n: p.n })}</small></span>
                  </Link>))}
              </div>
            </>)}

          <section className="band band2">
            <div className="sec rv in" style={{ marginTop: 44 }}><h2>{t('howTitle')}</h2><Link href="/sell" style={{ color: '#fff' }}>{t('startSelling')}</Link></div>
            <div className="steps">
              {([['search', 's1'], ['chat', 's2'], ['user', 's3']] as [IconName, string][]).map(([ic, k], i) => (
                <div className="step" key={k}><span className="num">{i + 1}</span><span className="si"><Icon name={ic} size={24} /></span><b>{t(k)}</b><p>{t(`${k}p`)}</p></div>))}
            </div>
          </section>
          <div className="sec rv in"><h2>{t('trustTitle')}</h2></div>
          <div className="trust">
            {([['check', 't1'], ['star', 't2'], ['shield', 't3'], ['flag', 't4']] as [IconName, string][]).map(([ic, k]) => (
              <div className="tr rv in" key={k}><span className="si"><Icon name={ic} size={22} /></span><b>{t(k)}</b><p>{t(`${k}p`)}</p></div>))}
          </div>
        </div>
      </main>
      <PgFooter chatUnread={chatUnread} />
    </div>
  );
}
