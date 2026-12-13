import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { CategoryGrid } from '@/components/CategoryGrid';
import { ListingGrid } from '@/components/ListingGrid';
import { Icon } from '@/components/Icon';
import { Wordmark } from '@/components/Logo';
import { fetchListings } from '@/lib/listings';

export default async function Home() {
  if (!(await cookies()).get('gm_intro')) redirect('/welcome');
  const t = await getTranslations('home');
  const { items, error } = await fetchListings({ limit: 12 });
  return (
    <div className="shell wide">
      <header style={{ padding: 'calc(16px + env(safe-area-inset-top)) 16px 8px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Wordmark size={22} />
        <h1 className="brand-font" style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.15 }}>{t('greeting')}<br />{t('tagline')}</h1>
        <Link href="/search" className="input" style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--muted)', textDecoration: 'none' }}>
          <Icon name="search" size={20} />{t('searchPlaceholder')}
        </Link>
      </header>
      <main className="page" style={{ gap: 24 }}>
        <section aria-labelledby="cats"><h2 id="cats" style={{ fontSize: 19, fontWeight: 800, marginBottom: 12 }}>{t('categories')}</h2><CategoryGrid /></section>
        <section aria-labelledby="fresh">
          <h2 id="fresh" style={{ fontSize: 19, fontWeight: 800, marginBottom: 12 }}>{t('fresh')}</h2>
          {error ? <p className="empty">{t('loadError')}</p> : items.length === 0 ? (
            <div className="empty card-box">
              <h3 style={{ color: 'var(--ink)', fontSize: 17, fontWeight: 800 }}>{t('emptyTitle')}</h3>
              <p>{t('emptyText')}</p>
              <Link href="/sell" className="btn small" style={{ textDecoration: 'none' }}>{t('sellCta')}</Link>
            </div>
          ) : <ListingGrid items={items} />}
        </section>
      </main>
      <BottomNav />
    </div>
  );
}
