import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { TopBar } from '@/components/TopBar';
import { createClient } from '@/lib/supabase/server';

type Row = { conversation_id: string; listing_title: string; listing_status: string; other_name: string | null; last_body: string | null; last_kind: string | null; last_at: string; unread: number };

export default async function Inbox() {
  const t = await getTranslations('chat');
  const f = await getFormatter();
  let user = null; let rows: Row[] = [];
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    user = (await supabase.auth.getUser()).data.user;
    if (user) rows = ((await supabase.rpc('my_inbox')).data as Row[] | null) ?? [];
  }
  const preview = (r: Row) => (r.last_kind === 'offer' ? t('lastOffer') : r.last_kind === 'meetup' ? t('lastMeetup') : r.last_body ?? '');
  return (
    <div className="shell">
      <TopBar title={t('inboxTitle')} />
      <main>
        {!user ? (
          <div className="empty"><p>{t('signInText')}</p><Link href="/signin" className="btn small" style={{ textDecoration: 'none' }}>{t('contactSignIn')}</Link></div>
        ) : rows.length === 0 ? (
          <div className="empty"><h2 style={{ color: 'var(--ink)', fontSize: 19 }}>{t('inboxEmpty')}</h2><p>{t('inboxEmptyText')}</p></div>
        ) : rows.map((r) => (
          <Link key={r.conversation_id} href={`/chat/${r.conversation_id}`} className="conv-row">
            <span className="avatar" aria-hidden>{(r.other_name ?? '?').slice(0, 1).toUpperCase()}</span>
            <span className="txt"><b>{r.other_name ?? '-'}</b><span>{r.listing_title}</span><span style={{ color: r.unread ? 'var(--ink)' : undefined, fontWeight: r.unread ? 700 : 400 }}>{preview(r)}</span></span>
            <span style={{ display: 'grid', justifyItems: 'end', gap: 6 }}>
              <small className="help">{f.dateTime(new Date(r.last_at), { month: 'short', day: 'numeric' })}</small>
              {r.unread > 0 && <span className="badge-n" aria-label={t('unread', { n: r.unread })}>{r.unread}</span>}
            </span>
          </Link>
        ))}
      </main>
      <BottomNav />
    </div>
  );
}
