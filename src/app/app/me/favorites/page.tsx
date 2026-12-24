import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { TopBar } from '../../TopBar';
import { AppCard } from '../../AppCard';
import { AppNav } from '../../AppNav';
import { createClient } from '@/lib/supabase/server';
import { photoUrl, type ListingCard } from '@/lib/listings';

export const dynamic = 'force-dynamic';

export default async function AppFavorites() {
  const t = await getTranslations('profile');
  const ta = await getTranslations('app');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/app/me');
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) redirect('/app/signin?next=/app/me/favorites');
  const { data } = await supabase.from('favorites')
    .select('created_at,listing:listings!inner(id,title,price_centavos,status,category_id,created_at,town:places!listings_town_id_fkey(name),listing_photos(path,position))')
    .eq('user_id', user.id).order('created_at', { ascending: false }).limit(100);
  const items: ListingCard[] = (data ?? []).flatMap((row) => {
    const r = row.listing as unknown as Record<string, unknown> | null;
    if (!r || !['available', 'reserved', 'sold'].includes(r.status as string)) return [];
    const ph = ((r.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position)[0];
    return [{ id: r.id as string, title: r.title as string, price_centavos: r.price_centavos as number, status: r.status as string, category_id: r.category_id as string,
      created_at: r.created_at as string, town: (r.town as { name: string } | null)?.name ?? null, photo: photoUrl(ph?.path ?? null) }];
  });
  return (
    <><div className="view scroll"><TopBar title={t('favorites')} back="/app/me" />{items.length ? <div className="grid">{items.map((it) => <AppCard key={it.id} it={it} />)}</div> : <div className="empty"><p>{t('noFavorites')}</p></div>}</div><AppNav labels={{ home: ta('navHome'), search: ta('navSearch'), sell: ta('navSell'), chat: ta('navChat'), me: ta('navMe') }} /></>
  );
}
