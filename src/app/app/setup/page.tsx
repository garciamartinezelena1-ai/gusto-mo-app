import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/safe-next';
import { AppSetupForm } from './AppSetupForm';

export const dynamic = 'force-dynamic';

export default async function AppSetup({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/app/signin');
  const { data: profile } = await supabase.from('profiles').select('display_name, onboarded').eq('id', user.id).single();
  if (profile?.onboarded) redirect(safeNext(next, '/app'));
  return <div className="view scroll"><AppSetupForm initialName={profile?.display_name ?? ''} userId={user.id} /></div>;
}
