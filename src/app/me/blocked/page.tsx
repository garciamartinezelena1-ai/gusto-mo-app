import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { TopBar } from '@/components/TopBar';
import { createClient } from '@/lib/supabase/server';
import { UnblockButton } from './UnblockButton';

export default async function BlockedUsers() {
  const t = await getTranslations('safety');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/me');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/signin');
  const rows = ((await supabase.rpc('my_blocked_users')).data as { user_id: string; display_name: string | null }[] | null) ?? [];
  return (
    <div className="shell no-nav">
      <TopBar title={t('blockedTitle')} fallbackHref="/me" />
      <main className="page">
        <p className="help">{t('blockedHelp')}</p>
        {rows.length === 0 ? <p className="empty">{t('blockedEmpty')}</p> : rows.map((r) => (
          <div key={r.user_id} className="list-row" data-testid="blocked-row">
            <span className="conv-row avatar" style={{ width: 40, height: 40, padding: 0, border: 0, background: 'linear-gradient(145deg,var(--brand),var(--brand-deep))', borderRadius: '50%', color: '#fff', display: 'grid', placeItems: 'center' }} aria-hidden>{(r.display_name ?? '?').slice(0, 1).toUpperCase()}</span>
            <span style={{ flex: 1 }}>{r.display_name ?? '-'}</span>
            <UnblockButton me={user.id} blockedId={r.user_id} label={t('unblock')} />
          </div>
        ))}
      </main>
    </div>
  );
}
