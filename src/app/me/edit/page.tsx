import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PgPage } from '@/components/proto/PgPage';
import { createClient } from '@/lib/supabase/server';
import { EditProfile } from './EditProfile';

export default async function EditProfilePage() {
  const t = await getTranslations('profile');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/me');
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) redirect('/signin');
  const { data } = await supabase.from('profiles').select('display_name,about,avatar_path').eq('id', user.id).single();
  return (<PgPage title={t('edit')}><EditProfile userId={user.id} name={data?.display_name ?? ''} about={data?.about ?? ''} avatarPath={data?.avatar_path ?? null} /></PgPage>);
}
