import { getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { TopBar } from '@/components/TopBar';
import { CategoryGrid } from '@/components/CategoryGrid';
import { ListingGrid } from '@/components/ListingGrid';
import { fetchListings } from '@/lib/listings';
import cats from '@/data/categories.json';

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string }> }) {
  const sp = await searchParams;
  const cat = cats.some((c) => c.id === sp.cat) ? sp.cat : undefined;
  const q = sp.q?.slice(0, 60);
  const t = await getTranslations('home');
  const c = await getTranslations('categories');
  const { items, error } = q || cat ? await fetchListings({ q, cat }) : { items: [], error: false };
  return (
    <div className="shell">
      <TopBar title={cat ? c(cat) : t('searchPlaceholder')} />
      <main className="page">
        <form action="/search" role="search">
          {cat && <input type="hidden" name="cat" value={cat} />}
          <input className="input" type="search" name="q" defaultValue={q} placeholder={t('searchPlaceholder')} aria-label={t('searchPlaceholder')} />
        </form>
        {!q && !cat ? <CategoryGrid /> : error ? <p className="empty">{t('loadError')}</p> : items.length === 0 ? <p className="empty">{t('emptyTitle')}</p> : <ListingGrid items={items} />}
      </main>
      <BottomNav />
    </div>
  );
}
