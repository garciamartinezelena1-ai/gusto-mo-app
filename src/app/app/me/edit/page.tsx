import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { TopBar } from '../../TopBar';
import { createClient } from '@/lib/supabase/server';
import { AppEditProfile } from './AppEditProfile';

export const dynamic = 'force-dynamic';

export default async function AppEditProfilePage() {
  const t = await getTranslations('profile');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/app/me');
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) redirect('/app/signin?next=/app/me/edit');
  const { data } = await supabase.from('profiles').select('display_name,about,avatar_path').eq('id', user.id).single();
  return (<div className="view scroll"><TopBar title={t('edit')} back="/app/me" /><AppEditProfile userId={user.id} name={data?.display_name ?? ''} about={data?.about ?? ''} avatarPath={data?.avatar_path ?? null} /></div>);
}
