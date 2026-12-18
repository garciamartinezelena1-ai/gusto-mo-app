import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/safe-next';
import { PgPage } from '@/components/proto/PgPage';
import { SetupForm } from './SetupForm';

export default async function Setup({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/signin');
  const { data: profile } = await supabase.from('profiles').select('display_name, onboarded').eq('id', user.id).single();
  if (profile?.onboarded) redirect(safeNext(next));
  return <PgPage><SetupForm initialName={profile?.display_name ?? ''} userId={user.id} /></PgPage>;
}
