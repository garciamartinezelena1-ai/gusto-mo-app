import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { TopBar } from '@/components/TopBar';
import { createClient } from '@/lib/supabase/server';
import { EditShop } from './EditShop';

export default async function EditShopPage() {
  const t = await getTranslations('shop');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/me');
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) redirect('/signin');
  const { data: s } = await supabase.from('shops').select('id,name,description,location_text,opening_hours,contact').eq('owner_id', user.id).maybeSingle();
  if (!s) redirect('/me');
  return (<div className="shell"><TopBar title={t('edit')} /><EditShop shop={s} /><BottomNav /></div>);
}
