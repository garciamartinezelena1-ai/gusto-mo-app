import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { appNext } from '../_a/appNext';
import { AppSetupForm } from './AppSetupForm';

export const dynamic = 'force-dynamic';

export default async function AppSetup({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/app/signin?next=${encodeURIComponent(`/app/setup${next ? `?next=${encodeURIComponent(next)}` : ''}`)}`);
  const { data: profile } = await supabase.from('profiles').select('display_name, onboarded').eq('id', user.id).single();
  if (profile?.onboarded) redirect(appNext(next));
  return <div className="view scroll"><AppSetupForm initialName={profile?.display_name ?? ''} userId={user.id} /></div>;
}
