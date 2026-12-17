import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { CategoryGrid } from '@/components/CategoryGrid';
import { ListingGrid } from '@/components/ListingGrid';
import { Icon, type IconName } from '@/components/Icon';
import { Wordmark } from '@/components/Logo';
import { fetchListings } from '@/lib/listings';
import { fetchHomeStats } from '@/lib/homestats';

const TOWN_CARDS = [{ key: 'elnido', town: 'El Nido', slug: 'el-nido' }, { key: 'portbarton', town: 'San Vicente', slug: 'port-barton' }] as const;
const STEPS: { icon: IconName; key: 'find' | 'chat' | 'meet' }[] = [{ icon: 'search', key: 'find' }, { icon: 'chat', key: 'chat' }, { icon: 'user', key: 'meet' }];

export default async function Home() {
  if (!(await cookies()).get('gm_intro')) redirect('/welcome');
  const t = await getTranslations('home');
  const tf = await getTranslations('filters');
  const [{ items, error }, stats] = await Promise.all([fetchListings({ limit: 24 }), fetchHomeStats()]);
  const fresh = items.slice(0, 12);
  const deals = items.filter((i) => i.was && i.was > i.price_centavos).slice(0, 8);
  return (
    <div className="shell wide">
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
        </div>
        <div className="hero-towns" aria-label={t('towns')}>
          {TOWN_CARDS.map((c) => (
            <Link key={c.key} href={`/place/${c.slug}`} className="town-card">
              <Icon name="pin" size={22} />
              <b className="brand-font">{tf(`towns.${c.key}`)}</b>
              <span>{stats.byTown[c.town] ? t('count', { n: stats.byTown[c.town] }) : t('townEmpty')}</span>
            </Link>
          ))}
        </div>
      </header>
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
      <BottomNav />
    </div>
  );
}
