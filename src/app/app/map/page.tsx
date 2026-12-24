import { getTranslations } from 'next-intl/server';
import { fetchListings } from '@/lib/listings';
import { TopBar } from '../TopBar';
import { AppMap } from './AppMap';

export const dynamic = 'force-dynamic';

export default async function AppMapPage() {
  const t = await getTranslations('map');
  const { items, error } = await fetchListings({ limit: 120 });
  const rows = items.map((i) => ({ id: i.id, title: i.title, price: i.price_centavos, photo: i.photo, town: i.town }));
  return (<><TopBar title={t('title')} back="/app" /><AppMap items={rows} error={error} /></>);
}
