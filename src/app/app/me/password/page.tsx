import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { TopBar } from '../../TopBar';
import { AppPasswordForm } from './PasswordForm';

export const dynamic = 'force-dynamic';

export default async function AppPassword() {
  const t = await getTranslations('auth');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/app/me');
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) redirect('/app/signin?next=/app/me/password');
  return <div className="view scroll"><TopBar title={t('pwTitle')} back="/app/me" /><div className="box" style={{ margin: 16 }}><p className="muted" style={{ marginTop: 0 }}>{t('pwHelp')}</p><AppPasswordForm /></div></div>;
}
