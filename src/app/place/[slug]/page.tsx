import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PgShell } from '@/components/proto/PgShell';
import { PgCard } from '@/components/proto/PgCards';
import cats from '@/data/categories.json';
import { Icon as PIcon, type IconName } from '@/components/Icon';
import { getTranslations as gt } from 'next-intl/server';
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
  const tcat = await gt('categories');
  return (
    <PgShell>
      <div className="wrap" style={{ paddingTop: 36, paddingBottom: 48 }}>
        <h1 style={{ fontSize: 'clamp(32px,4vw,52px)' }}>{t('title', { name })}</h1>
        <p className="muted" style={{ fontSize: 18, maxWidth: 640 }}>{t(`intro.${place.key}`)}</p>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', margin: '8px 0 28px' }}>
          <Link href={`/search?town=${encodeURIComponent(place.town)}`} className="btn" style={{ textDecoration: 'none' }}>{t('seeAll')}</Link>
          <Link href="/sell" className="btn ghost" style={{ textDecoration: 'none' }}>{th('sellCta')}</Link>
          <span className="muted">{items.length ? th('count', { n: items.length }) : th('townEmpty')}</span>
        </div>
        {items.length > 0 && (
          <>
            <div className="sec"><h2>{th('categories')}</h2></div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))', gap: 12 }}>
              {cats.map((c) => (
                <Link key={c.id} href={`/search?cat=${c.id}&town=${encodeURIComponent(place.town)}`} className="catc" style={{ ['--tb' as string]: c.color, ['--tf' as string]: c.color2, textDecoration: 'none' }}>
                  <span className="ci"><PIcon name={c.icon as IconName} size={22} /></span>
                  <span><b>{tcat(c.id)}</b><small>{stats.byCategory[c.id] ?? 0}</small></span>
                </Link>
              ))}
            </div>
          </>
        )}
        <div className="sec"><h2>{t('latest', { name })}</h2></div>
        {error ? <p className="empty">{th('loadError')}</p> : items.length === 0 ? (
          <div className="empty box">
            <h3 style={{ fontSize: 17 }}>{t('emptyTitle', { name })}</h3>
            <p>{t('emptyText')}</p>
            <Link href="/sell" className="btn" style={{ textDecoration: 'none' }}>{th('sellCta')}</Link>
          </div>
        ) : <div className="grid">{await Promise.all(items.slice(0, 24).map((it, i) => <PgCard key={it.id} it={it} si={i} />))}</div>}
        <p className="muted" style={{ fontSize: 13, marginTop: 28 }}>{t('safety')} <Link href="/help" style={{ color: 'var(--b)', fontWeight: 700 }}>{t('helpLink')}</Link></p>
      </div>
    </PgShell>
  );
}
