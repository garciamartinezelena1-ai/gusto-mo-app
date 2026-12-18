import { getTranslations } from 'next-intl/server';
import { PgShell } from '@/components/proto/PgShell';
import { fetchListings } from '@/lib/listings';
import { MapExplorer } from './MapExplorer';

export async function generateMetadata() { const t = await getTranslations('map'); return { title: t('title') }; }

export default async function MapPage() {
  const { items, error } = await fetchListings({ limit: 120 });
  const rows = items.map((i) => ({ id: i.id, title: i.title, price: i.price_centavos, photo: i.photo, town: i.town }));
  return <PgShell><MapExplorer items={rows} error={error} /></PgShell>;
}
