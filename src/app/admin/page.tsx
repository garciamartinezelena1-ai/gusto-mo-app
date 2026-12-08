import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { TopBar } from '@/components/TopBar';
import { createClient } from '@/lib/supabase/server';
import { ModerationQueue, type QueueRow } from './ModerationQueue';

// Admin check happens on the server through the database (admin_users table, no client access). A non-admin sees a 404.
export default async function Admin() {
  const t = await getTranslations('admin');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/signin');
  const { data: isAdmin } = await supabase.rpc('is_admin');
  if (isAdmin !== true) notFound();
  const rows = ((await supabase.rpc('admin_report_queue')).data as QueueRow[] | null) ?? [];
  return (
    <div className="shell no-nav">
      <TopBar title={t('title')} fallbackHref="/me" />
      <main className="page">
        <p className="help" data-testid="queue-count">{t('count', { n: rows.length })}</p>
        <ModerationQueue rows={rows} />
      </main>
    </div>
  );
}
