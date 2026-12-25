import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { TopBar } from '../TopBar';
import { AppNav } from '../AppNav';
import { createClient } from '@/lib/supabase/server';
import type { Notif } from '@/lib/notifications';
import { AppNotificationList } from './AppNotificationList';
import '../_b/b.css';

export const dynamic = 'force-dynamic';

export default async function AppNotifications() {
  const t = await getTranslations('notifs');
  const ta = await getTranslations('app');
  let user = null; let rows: Notif[] = [];
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    user = (await supabase.auth.getUser()).data.user;
    if (user) {
      const res = await supabase.from('notifications').select('id,type,body,link,read_at,created_at,priority').order('created_at', { ascending: false }).limit(60);
      if (res.error) throw new Error('notifications'); // the app error screen (retry), not "nothing yet"
      rows = (res.data as Notif[] | null) ?? [];
    }
  }
  return (
    <><div className="view scroll"><TopBar title={t('title')} back="/app" />
      {!user ? <div className="empty"><p>{t('signIn')}</p><Link href="/app/signin?next=/app/notifications" className="btn" style={{ textDecoration: 'none' }}>{t('signInCta')}</Link></div> : <AppNotificationList initial={rows} />}
    </div><AppNav labels={{ home: ta('navHome'), search: ta('navSearch'), sell: ta('navSell'), chat: ta('navChat'), me: ta('navMe') }} /></>
  );
}
