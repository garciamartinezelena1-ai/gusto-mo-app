import { getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { TopBar } from '@/components/TopBar';
import { CategoryGrid } from '@/components/CategoryGrid';
import { ListingGrid } from '@/components/ListingGrid';
import { fetchListings } from '@/lib/listings';
import { activeFilterCount, hasAnyCriteria, parseSearch } from '@/lib/search';
import { Filters } from './Filters';

export default async function Search({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const f = parseSearch(await searchParams);
  const t = await getTranslations('home');
  const c = await getTranslations('categories');
  const extra = activeFilterCount(f);
  const searching = hasAnyCriteria(f);
  const { items, error } = searching ? await fetchListings({ q: f.q, cat: f.cat, filters: extra ? f : undefined }) : { items: [], error: false };
  return (
    <div className="shell wide">
      <TopBar title={f.cat ? c(f.cat) : t('searchPlaceholder')} />
      <main className="page">
        <Filters filters={f} count={extra} />
        {!searching ? <CategoryGrid /> : error ? <p className="empty">{t('loadError')}</p> : items.length === 0 ? <p className="empty" data-testid="no-results">{extra ? t('noMatches') : t('emptyTitle')}</p> : <ListingGrid items={items} />}
      </main>
      <BottomNav />
    </div>
  );
}
