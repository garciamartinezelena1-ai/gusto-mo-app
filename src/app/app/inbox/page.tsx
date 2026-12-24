import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { photoUrl } from '@/lib/listings';
import { Avatar } from '@/components/Avatar';
import { AppNav } from '../AppNav';

export const dynamic = 'force-dynamic';

type Row = { conversation_id: string; listing_title: string; listing_status: string; other_name: string | null; last_body: string | null; last_kind: string | null; last_at: string; unread: number; other_avatar?: string | null; listing_photo?: string | null; i_am_seller?: boolean };

export default async function AppInbox({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const t = await getTranslations('chat');
  const ta = await getTranslations('app');
  const f = await getFormatter();
  const fl = (await searchParams).f;
  const filter = fl === 'buy' || fl === 'sell' ? fl : undefined;
  let signedIn = false; let rows: Row[] = [];
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    signedIn = Boolean((await supabase.auth.getUser()).data.user);
    if (signedIn) rows = ((await supabase.rpc('my_inbox')).data as Row[] | null) ?? [];
  }
  const unread = rows.reduce((a, r) => a + (r.unread ?? 0), 0);
  const shown = filter ? rows.filter((r) => (filter === 'sell' ? r.i_am_seller : !r.i_am_seller)) : rows;
  const preview = (r: Row) => (r.last_kind === 'offer' ? t('lastOffer') : r.last_kind === 'meetup' ? t('lastMeetup') : r.last_body ?? '');
  const tabs = [{ k: 'tabAll', href: '/app/inbox', on: !filter }, { k: 'tabBuy', href: '/app/inbox?f=buy', on: filter === 'buy' }, { k: 'tabSell', href: '/app/inbox?f=sell', on: filter === 'sell' }];
  return (
    <>
      <div className="view scroll">
        <header className="top"><h2 className="disp">{t('inboxTitle')}</h2></header>
        <div className="tabs" role="tablist" style={{ margin: '12px 16px' }}>
          {tabs.map((x) => <Link key={x.k} role="tab" aria-selected={x.on} className={x.on ? 'on' : ''} href={x.href} style={{ flex: 1, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 11, fontWeight: 700, fontSize: 14, ...(x.on ? { background: '#fff', boxShadow: '0 1px 4px rgba(0,0,0,.08)' } : { color: 'var(--m)' }) }}>{t(x.k)}</Link>)}
        </div>
        {!signedIn ? (
          <div className="empty"><p>{t('signInText')}</p><Link href="/app/signin?next=/app/inbox" className="btn" style={{ marginTop: 12 }}>{t('contactSignIn')}</Link></div>
        ) : shown.length === 0 ? (
          <div className="empty"><b style={{ color: 'var(--t)', fontSize: 18 }}>{t('inboxEmpty')}</b><p>{t('inboxEmptyText')}</p></div>
        ) : shown.map((r) => (
          <Link key={r.conversation_id} href={`/app/chat/${r.conversation_id}`} className="list-item">
            <span style={{ position: 'relative', width: 52, height: 52, flex: 'none' }}>
              {r.listing_photo
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={photoUrl(r.listing_photo) ?? ''} alt="" width={52} height={52} style={{ width: 52, height: 52, borderRadius: 14, objectFit: 'cover' }} />
                : <span aria-hidden style={{ width: 52, height: 52, borderRadius: 14, background: '#DCE6E3', display: 'block' }} />}
              <span style={{ position: 'absolute', right: -6, bottom: -6, border: '2px solid #fff', borderRadius: '50%', lineHeight: 0 }}><Avatar path={r.other_avatar} name={r.other_name} size={24} /></span>
            </span>
            <span style={{ flex: 1, minWidth: 0, display: 'grid', gap: 2 }}>
              <b style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.listing_title}</b>
              <span className="muted" style={{ fontSize: 12 }}>{r.other_name ?? '-'} · <b style={{ color: r.i_am_seller ? 'var(--b)' : 'var(--t)' }}>{r.i_am_seller ? t('tagSell') : t('tagBuy')}</b></span>
              <span style={{ fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: r.unread ? 700 : 400, color: r.unread ? 'var(--t)' : 'var(--m)' }}>{preview(r)}</span>
            </span>
            <span style={{ display: 'grid', justifyItems: 'end', gap: 6 }}>
              <small className="muted">{f.dateTime(new Date(r.last_at), { month: 'short', day: 'numeric' })}</small>
              {r.unread > 0 && <span aria-label={t('unread', { n: r.unread })} style={{ minWidth: 20, height: 20, borderRadius: 10, background: '#E4572E', color: '#fff', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 6px' }}>{r.unread}</span>}
            </span>
          </Link>
        ))}
      </div>
      <AppNav unread={unread} labels={{ home: ta('navHome'), search: ta('navSearch'), sell: ta('navSell'), chat: ta('navChat'), me: ta('navMe') }} />
    </>
  );
}
