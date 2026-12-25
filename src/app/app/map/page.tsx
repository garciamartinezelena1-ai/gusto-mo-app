import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { CARD_SELECT, toCard, type Db } from '../_a/data';
import { AppMap } from './AppMap';
import '../_a/a.css';

export const dynamic = 'force-dynamic';

export default async function AppMapPage({ searchParams }: { searchParams: Promise<{ cat?: string; town?: string }> }) {
  const sp = await searchParams;
  await getTranslations('map');
  const db = (await createClient().catch(() => null)) as Db | null;
  let rows: { id: string; title: string; price: number; was: number | null; photo: string | null; town: string | null; place: string | null; cat: string }[] = [];
  let error = !db;
  if (db) {
    const { data, error: e } = await db.from('listings').select(CARD_SELECT).in('status', ['available', 'reserved']).order('created_at', { ascending: false }).limit(300);
    error = Boolean(e);
    rows = ((data ?? []) as unknown as Record<string, unknown>[]).map(toCard).map((i) => ({ id: i.id, title: i.title, price: i.price_centavos, was: i.was, photo: i.photo, town: i.town, place: i.place, cat: i.category_id }));
  }
  return <AppMap items={rows} error={error} initialCat={sp.cat ?? null} initialTown={sp.town ?? null} />;
}
