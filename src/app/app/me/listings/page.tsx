import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { TopBar } from '../../TopBar';
import { createClient } from '@/lib/supabase/server';
import { photoUrl } from '@/lib/listings';
import { AppMyListings } from './AppMyListings';
import type { MyListing } from '@/lib/mylistings';

export const dynamic = 'force-dynamic';

export default async function AppMyListingsPage() {
  const t = await getTranslations('mine');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/app/me');
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) redirect('/app/signin?next=/app/me/listings');
  const { data, error } = await supabase.from('listings')
    .select('id,title,price_centavos,previous_price_centavos,status,created_at,category_id,listing_photos(path,position)')
    .eq('seller_id', user.id).neq('status', 'removed').order('created_at', { ascending: false }).limit(200);
  if (error) throw new Error('listings'); // the app error screen (retry), not an empty list
  const ent = (await supabase.rpc('my_entitlements')).data as { listing_limit: number; active_listings: number }[] | null;
  const rows: MyListing[] = (data ?? []).map((l) => {
    const ph = ((l.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position)[0];
    return { id: l.id, title: l.title, price_centavos: l.price_centavos, previous_price_centavos: l.previous_price_centavos, status: l.status, created_at: l.created_at, category_id: l.category_id, photo: ph ? photoUrl(ph.path) : null };
  });
  return (
    <div className="view scroll"><TopBar title={t('title')} back="/app/me" /><AppMyListings initial={rows} limit={ent?.[0]?.listing_limit ?? 7} /></div>
  );
}
