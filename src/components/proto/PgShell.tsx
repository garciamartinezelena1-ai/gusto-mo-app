import { createClient } from '@/lib/supabase/server';
import { avatarUrl } from '@/lib/profile';
import '@/app/proto.css';
import { PgHeader } from './PgHeader';
import { PgFooter } from './PgFooter';

/** The prototype's page frame (header with live counters, content, footer) for every inner page. */
export async function PgShell({ children, activeCat, bare }: { children: React.ReactNode; activeCat?: string; bare?: boolean }) {
  let signedIn = false; let initial = '?'; let avatar: string | null = null; let unread = 0; let chatUnread = 0;
  const supabase = await createClient().catch(() => null);
  if (supabase) {
    const user = (await supabase.auth.getUser()).data.user;
    if (user) {
      signedIn = true;
      const [p, n, inbox] = await Promise.all([
        supabase.from('profiles').select('display_name,avatar_path').eq('id', user.id).maybeSingle(),
        supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
        supabase.rpc('my_inbox'),
      ]);
      initial = (p.data?.display_name ?? '?').trim().slice(0, 1).toUpperCase() || '?';
      avatar = avatarUrl(p.data?.avatar_path);
      unread = n.count ?? 0;
      chatUnread = ((inbox.data as { unread: number }[] | null) ?? []).reduce((a, r) => a + (r.unread ?? 0), 0);
    }
  }
  return (
    <div className="pg" style={{ minHeight: '100dvh' }}>
      <PgHeader signedIn={signedIn} initial={initial} avatar={avatar} unread={unread} chatUnread={chatUnread} town="El Nido" activeCat={activeCat} />
      <main id="main">{children}</main>
      {!bare && <PgFooter chatUnread={chatUnread} />}
    </div>
  );
}
