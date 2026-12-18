import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PgPage } from '@/components/proto/PgPage';
import { createClient } from '@/lib/supabase/server';
import { PasswordForm } from './PasswordForm';

export async function generateMetadata() { const t = await getTranslations('auth'); return { title: t('pwTitle') }; }
export default async function PasswordPage() {
  const t = await getTranslations('auth');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/me');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/signin');
  return <PgPage title={t('pwTitle')}><div className="box" style={{ maxWidth: 480 }}><p className="help" style={{ marginTop: 0 }}>{t('pwHelp')}</p><PasswordForm /></div></PgPage>;
}
