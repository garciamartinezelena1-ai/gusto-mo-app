import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { TopBar } from '../../TopBar';
import { ShopForm } from '../ShopForm';
import '../../sell/sell.css';

export const dynamic = 'force-dynamic';

export default async function AppEditShop() {
  const a = await getTranslations('appSell');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/app/me');
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) redirect('/app/signin?next=/app/shop/edit');
  const { data: s } = await supabase.from('shops').select('id,name,description,location_text,opening_hours,contact').eq('owner_id', user.id).maybeSingle();
  if (!s) redirect('/app/shop/new');
  return (<div className="view scroll sell-view"><TopBar title={a('shopTitle')} back={`/app/shop/${s.id}`} /><ShopForm shop={s} /></div>);
}
