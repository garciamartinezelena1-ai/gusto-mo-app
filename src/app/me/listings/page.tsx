import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { TopBar } from '@/components/TopBar';
import { createClient } from '@/lib/supabase/server';
import { photoUrl } from '@/lib/listings';
import { MyListings } from './MyListings';
import type { MyListing } from '@/lib/mylistings';

export default async function MyListingsPage() {
  const t = await getTranslations('mine');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/me');
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) redirect('/signin');
  const { data } = await supabase.from('listings')
    .select('id,title,price_centavos,previous_price_centavos,status,created_at,category_id,listing_photos(path,position)')
    .eq('seller_id', user.id).neq('status', 'removed').order('created_at', { ascending: false }).limit(200);
  const ent = (await supabase.rpc('my_entitlements')).data as { listing_limit: number; active_listings: number }[] | null;
  const rows: MyListing[] = (data ?? []).map((l) => {
    const ph = ((l.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position)[0];
    return { id: l.id, title: l.title, price_centavos: l.price_centavos, previous_price_centavos: l.previous_price_centavos, status: l.status, created_at: l.created_at, category_id: l.category_id, photo: ph ? photoUrl(ph.path) : null };
  });
  return (
    <div className="shell">
      <TopBar title={t('title')} />
      <MyListings initial={rows} limit={ent?.[0]?.listing_limit ?? 7} />
      <BottomNav />
    </div>
  );
}
