import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { TopBar } from '../../TopBar';
import { createClient } from '@/lib/supabase/server';
import { shopImageUrl } from '@/lib/shop';
import { FollowingList, type FollowedShop } from './FollowingList';
import '../../_b/b.css';

export const dynamic = 'force-dynamic';

export default async function AppFollowing() {
  const t = await getTranslations('appMe');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/app/me');
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) redirect('/app/signin?next=/app/me/following');
  const { data, error } = await supabase.from('shop_follows').select('created_at,shop:shops(id,owner_id,name,logo_path,town:places!shops_town_id_fkey(name))').eq('user_id', user.id).order('created_at', { ascending: false }).limit(100);
  if (error) throw new Error('following');
  type Raw = { id: string; owner_id: string; name: string; logo_path: string | null; town: { name: string } | null };
  const shops = ((data ?? []) as unknown as { shop: Raw | null }[]).flatMap((r) => (r.shop && r.shop.id ? [r.shop] : []));
  const owners = shops.map((s) => s.owner_id);
  const [own, rv] = owners.length ? await Promise.all([
    supabase.from('listings').select('seller_id').in('seller_id', owners).in('status', ['available', 'reserved']).limit(1000),
    supabase.from('reviews').select('subject_user_id,stars').in('subject_user_id', owners).limit(2000),
  ]) : [{ data: [] }, { data: [] }];
  const items: FollowedShop[] = shops.map((s) => {
    const st = ((rv.data ?? []) as { subject_user_id: string; stars: number }[]).filter((x) => x.subject_user_id === s.owner_id);
    return { id: s.id, name: s.name, logo: shopImageUrl(s.logo_path), town: s.town?.name ?? null,
      avg: st.length ? Math.round((st.reduce((a, x) => a + x.stars, 0) / st.length) * 10) / 10 : null, n: ((own.data ?? []) as { seller_id: string }[]).filter((x) => x.seller_id === s.owner_id).length };
  });
  return <div className="view scroll nonav"><TopBar title={t('following')} back="/app/me" /><FollowingList userId={user.id} initial={items} /></div>;
}
