import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { Icon } from '@/components/Icon';
import { TopBar } from '../../TopBar';
import { ShopForm } from '../ShopForm';
import '../../sell/sell.css';

export const dynamic = 'force-dynamic';

/** Open your shop (needs an active Business plan; plans are never sold inside the app). */
export default async function AppNewShop() {
  const a = await getTranslations('appSell');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/app/me');
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) redirect('/app/signin?next=/app/shop/new');
  const { data: s } = await supabase.from('shops').select('id').eq('owner_id', user.id).maybeSingle();
  if (s) redirect('/app/shop/edit');
  const plan = ((await supabase.rpc('my_entitlements')).data as { plan: string }[] | null)?.[0]?.plan;
  return (
    <div className="view scroll sell-view">
      <TopBar title={a('shopTitle')} back="/app/me" />
      {plan === 'business' ? <ShopForm /> : (
        <div className="empty"><Icon name="store" size={44} stroke={1.5} /><p><b>{a('shopNoPlanTitle')}</b></p><p>{a('shopPlanNeeded')}</p>
          <Link href="/app/me" className="btn" style={{ marginTop: 12, textDecoration: 'none', color: '#fff' }}>{(await getTranslations('app'))('back')}</Link></div>)}
    </div>
  );
}
