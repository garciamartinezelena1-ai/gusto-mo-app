import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { TopBar } from '@/components/TopBar';
import { createClient } from '@/lib/supabase/server';
import type { Notif } from '@/lib/notifications';
import { NotificationList } from './NotificationList';

export default async function Notifications() {
  const t = await getTranslations('notifs');
  let user = null; let rows: Notif[] = [];
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    user = (await supabase.auth.getUser()).data.user;
    if (user) rows = ((await supabase.from('notifications').select('id,type,body,link,read_at,created_at').order('created_at', { ascending: false }).limit(60)).data as Notif[] | null) ?? [];
  }
  return (
    <div className="shell">
      <TopBar title={t('title')} />
      {!user ? <main className="empty"><p>{t('signIn')}</p><Link href="/signin" className="btn small" style={{ textDecoration: 'none' }}>{t('signInCta')}</Link></main> : <NotificationList initial={rows} />}
      <BottomNav />
    </div>
  );
}
