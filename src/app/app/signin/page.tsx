import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/safe-next';
import { LogoMark } from '@/components/Logo';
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
      <div style={{ display: 'flex', justifyContent: 'center', padding: '28px 0 4px' }}><LogoMark size={56} /></div>
      <AppSignInForm next={next} linkFailed={sp.error === '1'} />
    </div>
  );
}
