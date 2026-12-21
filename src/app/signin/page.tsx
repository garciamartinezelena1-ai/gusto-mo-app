import { redirect } from 'next/navigation';
import { PgPage } from '@/components/proto/PgPage';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/safe-next';
import { SignInForm } from './SignInForm';
import { getTranslations } from 'next-intl/server';
export async function generateMetadata() { const t = await getTranslations('auth'); return { title: t('title') }; }

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) redirect(next);
  }
  return <PgPage><div style={{ paddingTop: 10 }}><SignInForm next={next} linkFailed={sp.error === '1'} /></div></PgPage>;
}
