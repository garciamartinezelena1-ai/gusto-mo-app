import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { Avatar } from './Avatar';
import { photoUrl } from '@/lib/listings';

type Row = { conversation_id: string; listing_title: string; listing_status: string; other_name: string | null; last_body: string | null; last_kind: string | null; last_at: string; unread: number; other_avatar?: string | null; listing_photo?: string | null; i_am_seller?: boolean };

/** The signed-in user's conversations. Used by the inbox page and, on desktop, beside the open chat. */
export async function InboxList({ active, filter }: { active?: string; filter?: 'buy' | 'sell' }) {
  const t = await getTranslations('chat');
  const f = await getFormatter();
  let user = null; let rows: Row[] = [];
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    user = (await supabase.auth.getUser()).data.user;
    if (user) rows = ((await supabase.rpc('my_inbox')).data as Row[] | null) ?? [];
  }
  if (filter) rows = rows.filter((r) => (filter === 'sell' ? r.i_am_seller : !r.i_am_seller));
  const preview = (r: Row) => (r.last_kind === 'offer' ? t('lastOffer') : r.last_kind === 'meetup' ? t('lastMeetup') : r.last_body ?? '');
  if (!user) return (
    <div className="empty"><p>{t('signInText')}</p><Link href="/signin" className="btn small" style={{ textDecoration: 'none' }}>{t('contactSignIn')}</Link></div>
  );
  if (rows.length === 0) return (
    <div className="empty"><h2 style={{ color: 'var(--ink)', fontSize: 19 }}>{t('inboxEmpty')}</h2><p>{t('inboxEmptyText')}</p></div>
  );
  return (
    <>
      {rows.map((r) => (
        <Link key={r.conversation_id} href={`/chat/${r.conversation_id}`} className={`conv-row${active === r.conversation_id ? ' active' : ''}`} aria-current={active === r.conversation_id ? 'page' : undefined}>
          <span style={{ position: 'relative', width: 56, height: 56, flex: 'none' }}>
            {r.listing_photo
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={photoUrl(r.listing_photo) ?? ''} alt="" width={56} height={56} style={{ width: 56, height: 56, borderRadius: 14, objectFit: 'cover', background: 'var(--bg-bot)' }} />
              : <span aria-hidden style={{ width: 56, height: 56, borderRadius: 14, background: 'var(--bg-bot)', display: 'block' }} />}
            <span style={{ position: 'absolute', right: -6, bottom: -6, border: '2px solid var(--surface)', borderRadius: '50%', display: 'block', lineHeight: 0 }}><Avatar path={r.other_avatar} name={r.other_name} size={26} /></span>
          </span>
          <span className="txt"><b>{r.listing_title}</b><span>{r.other_name ?? '-'} · <em style={{ fontStyle: 'normal', fontWeight: 700, color: r.i_am_seller ? 'var(--b)' : 'var(--ink)' }}>{r.i_am_seller ? t('tagSell') : t('tagBuy')}</em></span><span style={{ color: r.unread ? 'var(--ink)' : undefined, fontWeight: r.unread ? 700 : 400 }}>{preview(r)}</span></span>
          <span style={{ display: 'grid', justifyItems: 'end', gap: 6 }}>
            <small className="help">{f.dateTime(new Date(r.last_at), { month: 'short', day: 'numeric' })}</small>
            {r.unread > 0 && <span className="badge-n" aria-label={t('unread', { n: r.unread })}>{r.unread}</span>}
          </span>
        </Link>
      ))}
    </>
  );
}
