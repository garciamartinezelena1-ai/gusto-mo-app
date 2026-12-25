import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/safe-next';
import { TopBar } from '../TopBar';
import { AppSignInForm } from './AppSignInForm';

export const dynamic = 'force-dynamic';
export async function generateMetadata() { const t = await getTranslations('auth'); return { title: t('title') }; }

export default async function AppSignIn({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, '/app');
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const { data: { user } } = await (await createClient()).auth.getUser();
    if (user) redirect(next);
  }
  return (
    <div className="view scroll">
      <TopBar title="" back="/app" />
      <AppSignInForm next={next} linkFailed={sp.error === '1'} />
    </div>
  );
}
