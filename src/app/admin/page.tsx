import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PgPage } from '@/components/proto/PgPage';
import { createClient } from '@/lib/supabase/server';
import { ModerationQueue, type QueueRow } from './ModerationQueue';

// Admin check happens on the server through the database (admin_users table, no client access). A non-admin sees a 404.
export default async function Admin() {
  const t = await getTranslations('admin');
  const tpay = await getTranslations('pay');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/signin');
  const { data: isAdmin } = await supabase.rpc('is_admin');
  if (isAdmin !== true) notFound();
  const rows = ((await supabase.rpc('admin_report_queue')).data as QueueRow[] | null) ?? [];
  return (
    <PgPage title={t('title')}>
      <div className="page">
        <Link href="/admin/payments" className="btn small" style={{ textDecoration: 'none', alignSelf: 'start' }}>{tpay('aLink')}</Link>
        <p className="help" data-testid="queue-count">{t('count', { n: rows.length })}</p>
        <ModerationQueue rows={rows} />
      </div>
    </PgPage>
  );
}
