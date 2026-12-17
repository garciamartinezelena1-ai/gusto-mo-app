import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { CategoryGrid } from '@/components/CategoryGrid';
import { ListingGrid } from '@/components/ListingGrid';
import { Icon, type IconName } from '@/components/Icon';
import { Wordmark } from '@/components/Logo';
import { fetchListings } from '@/lib/listings';
import { fetchHomeStats } from '@/lib/homestats';
import { CategoryStrip } from '@/components/CategoryStrip';
import { SiteFooter } from '@/components/SiteFooter';
import { createClient } from '@/lib/supabase/server';
import cats from '@/data/categories.json';

const TOWN_CARDS = [{ key: 'elnido', town: 'El Nido', slug: 'el-nido' }, { key: 'portbarton', town: 'San Vicente', slug: 'port-barton' }] as const;
const STEPS: { icon: IconName; key: 'find' | 'chat' | 'meet' }[] = [{ icon: 'search', key: 'find' }, { icon: 'chat', key: 'chat' }, { icon: 'user', key: 'meet' }];

export default async function Home() {
  if (!(await cookies()).get('gm_intro')) redirect('/welcome');
  const t = await getTranslations('home');
  const tc = await getTranslations('categories');
  const fm = await getFormatter();
  const tf = await getTranslations('filters');
  const [{ items, error }, stats] = await Promise.all([fetchListings({ limit: 24 }), fetchHomeStats()]);
  const fresh = items.slice(0, 12);
  const panel = items.slice(0, 3);
  let shops = 0;
  try { shops = (await (await createClient()).from('shops').select('id', { count: 'exact', head: true })).count ?? 0; } catch { /* stats are optional */ }
  const deals = items.filter((i) => i.was && i.was > i.price_centavos).slice(0, 8);
  return (
    <div className="shell wide">
      <CategoryStrip />
      <header className="hero">
        <div className="hero-copy">
          <span className="hero-logo"><Wordmark size={22} /></span>
          <h1 className="brand-font">{t('heroTitle')}</h1>
          <p className="lead">{t('lead')}</p>
          <form action="/search" method="get" className="hero-search" role="search">
            <Icon name="search" size={20} />
            <input name="q" type="search" className="input" placeholder={t('searchPlaceholder')} aria-label={t('searchPlaceholder')} maxLength={60} />
            <button type="submit" className="btn small">{t('searchBtn')}</button>
          </form>
          <div className="hero-ctas">
            <Link href="/sell" className="btn small" style={{ textDecoration: 'none' }}>{t('sellCta')}</Link>
            <Link href="/search" className="chip-link">{t('browseAll')}</Link>
          </div>
          {stats.total > 0 && (
            <dl className="hero-stats" data-testid="hero-stats">
              <div><dt>{t('count', { n: stats.total })}</dt></div>
              {shops > 0 && <div><dt>{t('statShops', { n: shops })}</dt></div>}
            </dl>)}
        </div>
        <div className="hero-towns hero-panel" aria-label={t('towns')}>
          {TOWN_CARDS.map((c) => (
            <Link key={c.key} href={`/place/${c.slug}`} className="town-card">
              <Icon name="pin" size={22} />
              <b className="brand-font">{tf(`towns.${c.key}`)}</b>
              <span>{stats.byTown[c.town] ? t('count', { n: stats.byTown[c.town] }) : t('townEmpty')}</span>
            </Link>
          ))}
          {panel.length > 0 && (
            <div className="panel-latest">
              <h2>{t('latest')}</h2>
              {panel.map((i) => (
                <Link key={i.id} href={`/listing/${i.id}`} className="panel-item">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {i.photo ? <img src={i.photo} alt="" /> : <span className="panel-ph" aria-hidden />}
                  <span><b>{fm.number(i.price_centavos / 100, { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 })}</b><small>{i.title}{i.town ? ` · ${i.town}` : ''}</small></span>
                </Link>))}
            </div>)}
        </div>
      </header>
      <div className="marquee" aria-hidden>
        <div className="marquee-track">
          {[0, 1].map((k) => <span key={k}>{cats.slice(0, 8).map((c) => <em key={c.id}>{tc(c.id)}</em>)}</span>)}
        </div>
      </div>
      <main className="page" style={{ gap: 32 }}>
        <section aria-labelledby="cats"><h2 id="cats" className="sec-h">{t('categories')}</h2><CategoryGrid counts={stats.byCategory} /></section>
        {deals.length > 0 && <section aria-labelledby="deals"><h2 id="deals" className="sec-h">{t('deals')}</h2><ListingGrid items={deals} /></section>}
        <section aria-labelledby="fresh">
          <h2 id="fresh" className="sec-h">{t('fresh')}</h2>
          {error ? <p className="empty">{t('loadError')}</p> : items.length === 0 ? (
            <div className="empty card-box">
              <h3 style={{ color: 'var(--ink)', fontSize: 17, fontWeight: 800 }}>{t('emptyTitle')}</h3>
              <p>{t('emptyText')}</p>
              <Link href="/sell" className="btn small" style={{ textDecoration: 'none' }}>{t('sellCta')}</Link>
            </div>
          ) : <ListingGrid items={fresh} />}
        </section>
        <section className="how" aria-labelledby="how">
          <h2 id="how" className="sec-h" style={{ color: '#fff' }}>{t('howTitle')}</h2>
          <ol className="how-steps">
            {STEPS.map((s, i) => (
              <li key={s.key}><span className="how-num">{i + 1}</span><Icon name={s.icon} size={24} /><b>{t(`how.${s.key}.h`)}</b><p>{t(`how.${s.key}.p`)}</p></li>))}
          </ol>
        </section>
      </main>
      <SiteFooter />
      <BottomNav />
    </div>
  );
}
