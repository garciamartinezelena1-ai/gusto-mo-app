import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { TopBar } from '@/components/TopBar';
import { createClient } from '@/lib/supabase/server';
import { NewShop } from './NewShop';

export default async function NewShopPage() {
  const t = await getTranslations('shop');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/me');
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) redirect('/signin');
  const { data: s } = await supabase.from('shops').select('id').eq('owner_id', user.id).maybeSingle();
  if (s) redirect(`/shop/${s.id}`);
  const plan = ((await supabase.rpc('my_entitlements')).data as { plan: string }[] | null)?.[0]?.plan;
  return (<div className="shell"><TopBar title={t('create')} />{plan === 'business' ? <NewShop /> : (
    <main className="page"><p className="card-box">{t('planNeeded')}</p></main>)}<BottomNav /></div>);
}
