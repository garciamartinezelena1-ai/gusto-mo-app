import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import cats from '@/data/categories.json';
import { createClient } from '@/lib/supabase/server';
import { fetchListings } from '@/lib/listings';
import { shopImageUrl } from '@/lib/shop';
import { Icon, type IconName } from '@/components/Icon';
import { LogoMark } from '@/components/Logo';
import { AppNav } from './AppNav';

export const dynamic = 'force-dynamic';

/** App home: same data as the website, different screen (header with greeting, categories, local shops, recent listings). */
export default async function AppHome() {
  const t = await getTranslations('app');
  const tc = await getTranslations('categories');
  const f = await getFormatter();
  const supabase = await createClient().catch(() => null);
  let unread = 0; let notif = 0;
  let shops: { id: string; name: string; logo_path: string | null; town: { name: string } | null }[] = [];
  if (supabase) {
    const user = (await supabase.auth.getUser()).data.user;
    const [s, inbox, n] = await Promise.all([
      supabase.from('shops').select('id,name,logo_path,town:places!shops_town_id_fkey(name)').order('created_at', { ascending: false }).limit(8),
      user ? supabase.rpc('my_inbox') : Promise.resolve({ data: null }),
      user ? supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null) : Promise.resolve({ count: 0 }),
    ]);
    shops = (s.data ?? []) as unknown as typeof shops;
    unread = ((inbox.data as { unread: number }[] | null) ?? []).reduce((a, r) => a + (r.unread ?? 0), 0);
    notif = n.count ?? 0;
  }
  const { items } = await fetchListings({ limit: 12 }).catch(() => ({ items: [] }));
  const price = (n: number) => `₱${f.number(n / 100, { maximumFractionDigits: 0 })}`;

  return (
    <>
      <div className="view scroll" >
        <div className="gm-hero" style={{ background: 'linear-gradient(170deg,#00C2A8,#00957F)', padding: '18px 16px 22px', color: '#fff', borderRadius: '0 0 28px 28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <LogoMark size={34} light /><span className="disp" style={{ fontSize: 24, flex: 1 }}>Gusto Mo</span>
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
          <Link className="chip" style={{ height: 42 }} href="/app/favorites"><Icon name="heart" size={18} />{t('favorites')}</Link>
          <Link className="chip" style={{ height: 42 }} href="/app/map"><Icon name="pin" size={18} />{t('map')}</Link>
          <Link className="chip" style={{ height: 42 }} href="/app/inbox"><Icon name="chat" size={18} />{t('messages')}</Link>
        </div>

        <h3 className="sec disp">{t('categories')}</h3>
        <div className="row" style={{ gap: 14 }}>
          {cats.map((c) => (
            <Link key={c.id} href={`/app/search?cat=${c.id}`} className="cat" style={{ flex: '0 0 auto', minWidth: 68 }}>
              <span className="i" style={{ background: `linear-gradient(140deg,${c.color},${c.color2})` }}><Icon name={c.icon as IconName} size={28} stroke={1.8} /></span>
              {tc(c.id)}
            </Link>
          ))}
        </div>

        {shops.length > 0 && (<>
          <h3 className="sec disp">{t('shops')}</h3>
          <div className="row">
            {shops.map((s) => {
              const logo = shopImageUrl(s.logo_path);
              return (
                <Link key={s.id} href={`/app/shop/${s.id}`} className="card" style={{ width: 200, flexShrink: 0, padding: 14, gap: 8 }}>
                  <span className="av" style={{ background: logo ? `#DCE6E3 url(${logo}) center/cover` : 'var(--p)', color: '#fff' }}>{logo ? '' : (s.name.trim()[0] ?? '?').toUpperCase()}</span>
                  <b style={{ fontSize: 15 }}>{s.name}</b>
                  {s.town?.name && <span className="muted" style={{ fontSize: 12 }}>{s.town.name}</span>}
                </Link>
              );
            })}
          </div>
        </>)}

        <h3 className="sec disp">{t('recent')} <Link href="/app/search" style={{ color: 'var(--b)', fontWeight: 700, fontSize: 13 }}>{t('seeAll')}</Link></h3>
        {items.length === 0 ? (
          <div className="empty">{t('empty')}</div>
        ) : (
          <div className="grid">
            {items.map((it) => {
              const c = cats.find((x) => x.id === it.category_id);
              return (
                <Link key={it.id} href={`/app/listing/${it.id}`} className="card">
                  {it.photo
                    ? <div className="art" style={{ height: 140, background: `#DCE6E3 url(${it.photo}) center/cover` }} />
                    : <div className="art" style={{ height: 140, background: c ? `linear-gradient(140deg,${c.color},${c.color2})` : '#DCE6E3', color: '#fff' }}>{c && <Icon name={c.icon as IconName} size={48} stroke={1.6} />}</div>}
                  <div className="info">
                    <div className="pr">{price(it.price_centavos)}</div>
                    <div className="ti">{it.title}</div>
                    <div className="lo">{it.place ?? it.town}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
      <AppNav unread={unread} labels={{ home: t('navHome'), search: t('navSearch'), sell: t('navSell'), chat: t('navChat'), me: t('navMe') }} />
    </>
  );
}
