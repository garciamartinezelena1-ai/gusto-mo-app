import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import cats from '@/data/categories.json';
import { Icon, type IconName } from '@/components/Icon';
import { shopImageUrl } from '@/lib/shop';
import { createClient } from '@/lib/supabase/server';
import { AppNav } from '../AppNav';
import { CardGrid } from '../_a/ACard';
import { FollowBtn } from '../_a/Follow';
import { XIcon } from '../_a/icons';
import { boostedSet, favsOf, plansOf, type Db } from '../_a/data';
import { tint } from '../_a/util';
import { SearchHead } from './SearchHead';
import { filterCount, href, parseSP } from './params';
import { searchProducts, searchShops } from './query';
import '../_a/a.css';

import { PageTitle } from '../_a/PageTitle';
export const dynamic = 'force-dynamic';

async function load(db: Db | null) {
  const out = { counts: {} as Record<string, number>, subs: {} as Record<string, number>, barangays: {} as Record<string, string[]> };
  if (!db) return out;
  try {
    const [c, b] = await Promise.all([
      db.from('listings').select('category_id').in('status', ['available', 'reserved']).limit(5000),
      db.from('places').select('name,parent:places!places_parent_id_fkey(name)').eq('level', 'barangay').limit(500),
    ]);
    for (const r of (c.data ?? []) as { category_id: string }[]) out.counts[r.category_id] = (out.counts[r.category_id] ?? 0) + 1;
    for (const r of (b.data ?? []) as unknown as { name: string; parent: { name: string } | null }[]) if (r.parent) (out.barangays[r.parent.name] ??= []).push(r.name);
    for (const k of Object.keys(out.barangays)) out.barangays[k].sort();
  } catch { /* optional */ }
  return out;
}

export default async function AppSearch({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const sp = parseSP(raw);
  const t = await getTranslations('appSearch');
  const ta = await getTranslations('app');
  const tc = await getTranslations('categories');
  const tsub = await getTranslations('subcategories');
  const db = (await createClient().catch(() => null)) as Db | null;
  const user = db ? (await db.auth.getUser()).data.user : null;
  const pageSize = 30;
  const n = Number(Array.isArray(raw.n) ? raw.n[0] : raw.n);
  const limit = Math.min(300, Math.max(pageSize, Math.floor(n) || pageSize));

  // No text and no category: the prototype shows the category cards instead of the whole catalogue.
  const landing = !sp.q && !sp.cat && sp.st === 'products' && filterCount(sp) === 0;
  const ql = sp.q?.toLowerCase();
  const catsShown = cats.filter((c) => !ql || tc(c.id).toLowerCase().includes(ql));
  const [meta, prod, shops, unreadRes] = await Promise.all([
    load(db),
    db && !landing ? searchProducts(db, sp, limit) : Promise.resolve({ items: [], total: 0, error: false }),
    db ? searchShops(db, sp) : Promise.resolve([]),
    user && db ? db.rpc('my_inbox') : Promise.resolve({ data: null }),
  ]);
  const unread = ((unreadRes.data as { unread: number }[] | null) ?? []).reduce((a, r) => a + (r.unread ?? 0), 0);
  const productCount = landing ? Object.values(meta.counts).reduce((a, b) => a + b, 0) : prod.total;

  const items = prod.items;
  const [plans, boosted, favs, followed, subRows] = db ? await Promise.all([
    plansOf(db, items.map((i) => i.seller_id)),
    boostedSet(db),
    favsOf(db, user?.id ?? null, items.map((i) => i.id)),
    user && shops.length ? db.from('shop_follows').select('shop_id').eq('user_id', user.id).in('shop_id', shops.map((s) => s.id)) : Promise.resolve({ data: [] }),
    sp.cat && sp.st === 'products' ? db.from('listings').select('subcategory_id').eq('category_id', sp.cat).in('status', ['available', 'reserved']).limit(3000) : Promise.resolve({ data: [] }),
  ]) : [new Map(), new Set<string>(), new Set<string>(), { data: [] }, { data: [] }];
  const followSet = new Set(((followed.data ?? []) as { shop_id: string }[]).map((r) => r.shop_id));
  for (const r of ((subRows.data ?? []) as { subcategory_id: string | null }[])) if (r.subcategory_id) meta.subs[r.subcategory_id] = (meta.subs[r.subcategory_id] ?? 0) + 1;
  const subs = sp.cat ? (cats.find((c) => c.id === sp.cat)?.subs as string[] | undefined) ?? [] : [];

  const deep = Boolean(sp.q || sp.cat || sp.st !== 'products' || filterCount(sp) > 0);
  const nfBase = { ...sp, sub: undefined };
  const moreHref = href(sp, { n: String(limit + pageSize) });

  return (
    <>
      <div className="view" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}><PageTitle title={ta('navSearch')} />
        <SearchHead sp={sp} deep={deep} barangays={meta.barangays} />
        <div className="a-band">
          <div className="tabs" style={{ margin: '0 16px 10px' }} role="tablist">
            {([['products', t('tabProducts'), productCount], ['shops', t('tabShops'), shops.length], ['cats', t('tabCats'), catsShown.length]] as const).map(([k, l, c]) => (
              <Link key={k} role="tab" aria-selected={sp.st === k} replace href={href({ ...sp, st: k })} scroll={false}
                style={{ flex: 1, height: 40, borderRadius: 11, fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, color: sp.st === k ? 'var(--t)' : 'var(--m)', background: sp.st === k ? '#fff' : 'none', boxShadow: sp.st === k ? 'var(--sh1)' : 'none' }}>
                {l} <span className="muted" style={{ fontWeight: 500 }}>{c}</span>
              </Link>))}
          </div>
          {sp.st !== 'cats' && (
            <div className="row" style={{ paddingBottom: 12 }}>
              <Link replace scroll={false} className={`chip${!sp.cat ? ' on' : ''}`} href={href({ ...nfBase, cat: undefined })}>{t('all')}</Link>
              {cats.map((c) => <Link replace scroll={false} key={c.id} className={`chip${sp.cat === c.id ? ' on' : ''}`} href={href({ ...nfBase, cat: c.id })}><Icon name={c.icon as IconName} size={16} />{tc(c.id)}</Link>)}
            </div>)}
        </div>
        {sp.cat && sp.st === 'products' && subs.length > 0 && (
          <div className="a-sub"><div className="row">
            <Link replace scroll={false} className={`chip${!sp.sub ? ' sel' : ''}`} style={{ height: 34, fontSize: 13 }} href={href({ ...sp, sub: undefined })}>{t('allOf', { cat: tc(sp.cat) })}</Link>
            {subs.map((s) => <Link replace scroll={false} key={s} className={`chip${sp.sub === s ? ' sel' : ''}`} style={{ height: 34, fontSize: 13 }} href={href({ ...sp, sub: s })}>{tsub(`${sp.cat}.${s}`)} <span className="muted" style={{ fontSize: 11 }}>{meta.subs[s] ?? 0}</span></Link>)}
          </div></div>)}

        <div className="scroll" style={{ padding: '14px 0 20px' }}>
          {sp.st === 'products' && (landing ? <Cards counts={meta.counts} t={t} tc={tc} />
            : prod.error ? <div className="empty"><XIcon name="search" size={44} stroke={1.5} /><p>{t('loadError')}</p></div>
            : (<>
              <p className="muted" style={{ margin: '0 16px 12px', fontSize: 12 }}>{t('results', { n: prod.total })}{sp.q ? ` ${t('forQ', { q: sp.q })}` : ''}</p>
              {items.length ? <CardGrid items={items} plans={Object.fromEntries(plans)} boosted={[...boosted]} favs={[...favs]} signedIn={!!user} />
                : <div className="empty" data-testid="no-results"><XIcon name="search" size={44} stroke={1.5} /><p><b>{t('nothing')}</b><br />{t('tryAnother')}</p></div>}
              {items.length > 0 && items.length < prod.total && limit < 300 && <div style={{ padding: 16 }}><Link replace scroll={false} className="btn ghost" href={moreHref}>{t('more')}</Link></div>}
            </>))}
          {sp.st === 'shops' && (
            <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {shops.length === 0 && <div className="empty" data-testid="no-shops"><XIcon name="store" size={44} stroke={1.5} /><p>{t('noShops')}</p></div>}
              {shops.map((s) => {
                const logo = shopImageUrl(s.logo_path);
                return (
                  <div key={s.id} className="box a-shop" data-testid="shop-card">
                    <Link href={`/app/shop/${s.id}`} className="main">
                      {logo ? <span className="av" style={{ background: `url('${logo}') center/cover` }} /> : <span className="av" style={{ background: tint(s.name) }}>{s.name.slice(0, 1).toUpperCase()}</span>}
                      <span style={{ minWidth: 0 }}>
                        <b className="name">{s.name}</b>
                        <span className="muted" style={{ fontSize: 12, display: 'block' }}><Icon name="pin" size={12} /> {s.town ?? ''}{s.avg ? ` · ★ ${s.avg}` : ''} · {t('nProducts', { n: s.n })}</span>
                        <span className="bzb" style={{ marginTop: 4 }}>BUSINESS</span>
                      </span>
                    </Link>
                    <FollowBtn shopId={s.id} following={followSet.has(s.id)} signedIn={!!user} />
                  </div>);
              })}
              <Link href="/app/shop/new" className="box" style={{ display: 'flex', gap: 12, alignItems: 'center', borderStyle: 'dashed' }}>
                <Icon name="store" size={22} />
                <span style={{ flex: 1, fontSize: 13 }}><b>{t('haveBiz')}</b><br /><span className="muted">{t('makeShop')}</span></span>
              </Link>
            </div>)}
          {sp.st === 'cats' && (catsShown.length ? <Cards counts={meta.counts} t={t} tc={tc} list={catsShown} /> : <div className="empty"><XIcon name="search" size={44} stroke={1.5} /><p>{t('nothing')}</p></div>)}
        </div>
      </div>
      <AppNav unread={unread} labels={{ home: ta('navHome'), search: ta('navSearch'), sell: ta('navSell'), chat: ta('navChat'), me: ta('navMe') }} />
    </>
  );
}

type Tr = Awaited<ReturnType<typeof getTranslations>>;
function Cards({ counts, t, tc, list = cats }: { counts: Record<string, number>; t: Tr; tc: Tr; list?: typeof cats }) {
  return (
    <>
      <p className="muted" style={{ margin: '0 16px 12px', fontSize: 13 }}>{t('pickCat')}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 12, padding: '0 16px' }}>
        {list.map((c) => {
          const n = counts[c.id] ?? 0;
          return (
            <Link replace scroll={false} key={c.id} href={href({ cat: c.id, sort: 'new', st: 'products' })} className="a-catcard" style={{ background: `linear-gradient(140deg,${c.color},${c.color2})` }}>
              <span className="ghost"><Icon name={c.icon as IconName} size={86} stroke={1.4} /></span>
              <span className="ico"><Icon name={c.icon as IconName} size={22} stroke={1.9} /></span>
              <span style={{ position: 'relative' }}><b className="disp">{tc(c.id)}</b><small>{t(`desc_${c.id}`)}</small><em>{t('nListings', { n })}</em></span>
            </Link>);
        })}
      </div>
    </>
  );
}
