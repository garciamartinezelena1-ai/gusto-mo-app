import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SetupForm } from './SetupForm';

export default async function Setup() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/signin');
  const { data: profile } = await supabase.from('profiles').select('display_name, onboarded').eq('id', user.id).single();
  if (profile?.onboarded) redirect('/');
  return <SetupForm initialName={profile?.display_name ?? ''} userId={user.id} />;
}
