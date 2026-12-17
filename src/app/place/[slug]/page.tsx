import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { CategoryGrid } from '@/components/CategoryGrid';
import { ListingGrid } from '@/components/ListingGrid';
import { Icon } from '@/components/Icon';
import { TopBar } from '@/components/TopBar';
import { fetchListings } from '@/lib/listings';
import { tally } from '@/lib/homestats';

// Only the two launch places exist. Port Barton is a barangay of San Vicente, so its listings are filed under San Vicente.
const PLACES = { 'el-nido': { key: 'elnido', town: 'El Nido' }, 'port-barton': { key: 'portbarton', town: 'San Vicente' } } as const;

export function generateStaticParams() { return Object.keys(PLACES).map((slug) => ({ slug })); }

export default async function PlacePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const place = PLACES[slug as keyof typeof PLACES];
  if (!place) notFound();
  const t = await getTranslations('place');
  const tf = await getTranslations('filters');
  const th = await getTranslations('home');
  const { items, error } = await fetchListings({ limit: 60, filters: { town: place.town, sort: 'new' } });
  const stats = tally(items.map((i) => ({ category_id: i.category_id, town: i.town ? { name: i.town } : null })));
  const name = tf(`towns.${place.key}`);
  return (
    <div className="shell wide">
      <TopBar title={name} />
      <header className="hero place-hero">
        <div className="hero-copy">
          <h1 className="brand-font">{t('title', { name })}</h1>
          <p className="lead">{t(`intro.${place.key}`)}</p>
          <div className="hero-ctas">
            <Link href={`/search?town=${encodeURIComponent(place.town)}`} className="btn small" style={{ textDecoration: 'none' }}>{t('seeAll')}</Link>
            <Link href="/sell" className="chip-link">{th('sellCta')}</Link>
          </div>
        </div>
        <div className="town-card" style={{ cursor: 'default' }}>
          <Icon name="pin" size={22} />
          <b className="brand-font">{name}</b>
          <span>{items.length ? th('count', { n: items.length }) : th('townEmpty')}</span>
        </div>
      </header>
      <main className="page" style={{ gap: 32 }}>
        {items.length > 0 && <section aria-labelledby="pc"><h2 id="pc" className="sec-h">{th('categories')}</h2><CategoryGrid counts={stats.byCategory} town={place.town} /></section>}
        <section aria-labelledby="pf">
          <h2 id="pf" className="sec-h">{t('latest', { name })}</h2>
          {error ? <p className="empty">{th('loadError')}</p> : items.length === 0 ? (
            <div className="empty card-box">
              <h3 style={{ color: 'var(--ink)', fontSize: 17, fontWeight: 800 }}>{t('emptyTitle', { name })}</h3>
              <p>{t('emptyText')}</p>
              <Link href="/sell" className="btn small" style={{ textDecoration: 'none' }}>{th('sellCta')}</Link>
            </div>
          ) : <ListingGrid items={items.slice(0, 24)} />}
        </section>
        <p className="muted" style={{ fontSize: 13 }}>{t('safety')} <Link href="/help" style={{ color: 'var(--brand-d, inherit)', fontWeight: 700 }}>{t('helpLink')}</Link></p>
      </main>
      <BottomNav />
    </div>
  );
}
