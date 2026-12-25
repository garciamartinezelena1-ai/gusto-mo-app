import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { photoUrl } from '@/lib/listings';
import { formatPeso } from '@/lib/money';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { AppNav } from '../AppNav';
import { Ico } from '../_b/Ico';
import { initial, tint } from '../_b/tint';
import '../_b/b.css';

import { PageTitle } from '../_a/PageTitle';
export const dynamic = 'force-dynamic';

type Row = { conversation_id: string; listing_title: string; listing_status: string; other_name: string | null; last_body: string | null; last_kind: string | null; last_at: string; unread: number; other_avatar?: string | null; listing_photo?: string | null; i_am_seller?: boolean };
type OfferRow = { conversation_id: string; offer_price_centavos: number; status: string; expires_at: string; created_at: string };
type MsgRow = { conversation_id: string; sender_id: string | null; created_at: string };

export default async function AppInbox({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const t = await getTranslations('chat');
  const tb = await getTranslations('appMe');
  const ta = await getTranslations('app');
  const fl = (await searchParams).f;
  const filter = fl === 'buy' || fl === 'sell' ? fl : undefined;
  let signedIn = false; let rows: Row[] = []; let uid = '';
  const lastOffer = new Map<string, OfferRow>(); const lastSender = new Map<string, string | null>();
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    const user = (await supabase.auth.getUser()).data.user;
    signedIn = Boolean(user); uid = user?.id ?? '';
    if (user) {
      const inbox = await supabase.rpc('my_inbox');
      if (inbox.error) throw new Error('inbox'); // the app error screen (retry), not a fake "no conversations"
      rows = (inbox.data as Row[] | null) ?? [];
      const ids = rows.map((r) => r.conversation_id);
      if (ids.length) {
        // Latest offer and latest sender of every chat (best effort: the list still works without them).
        const [o, m] = await Promise.all([
          supabase.from('offers').select('conversation_id,offer_price_centavos,status,expires_at,created_at').in('conversation_id', ids).order('created_at', { ascending: false }).limit(300),
          supabase.from('messages').select('conversation_id,sender_id,created_at').in('conversation_id', ids).order('created_at', { ascending: false }).limit(400),
        ]);
        for (const x of (o.data ?? []) as OfferRow[]) if (!lastOffer.has(x.conversation_id)) lastOffer.set(x.conversation_id, x);
        for (const x of (m.data ?? []) as MsgRow[]) if (!lastSender.has(x.conversation_id)) lastSender.set(x.conversation_id, x.sender_id);
      }
    }
  }
  const unread = rows.reduce((a, r) => a + (r.unread ?? 0), 0);
  const shown = filter ? rows.filter((r) => (filter === 'sell' ? r.i_am_seller : !r.i_am_seller)) : rows;
  const offerState = (o: OfferRow) => (o.status === 'PENDING' && new Date(o.expires_at).getTime() <= Date.now() ? 'EXPIRED' : o.status);
  const preview = (r: Row) => {
    if (r.last_kind === 'offer') {
      const o = lastOffer.get(r.conversation_id);
      return o ? <><Ico name="tag" size={13} /> {tb('offerPreview', { price: formatPeso(o.offer_price_centavos), status: tb(`offerSt.${offerState(o)}`) })}</> : t('lastOffer');
    }
    if (r.last_kind === 'meetup') return tb('meetupProposal');
    if (r.last_kind === 'system') return tb('reminder');
    const mine = uid && lastSender.get(r.conversation_id) === uid;
    return `${mine ? tb('you') : ''}${r.last_body ?? ''}` || tb('startChat');
  };
  const tabs = [{ k: 'tabAll', href: '/app/inbox', on: !filter }, { k: 'tabBuy', href: '/app/inbox?f=buy', on: filter === 'buy' }, { k: 'tabSell', href: '/app/inbox?f=sell', on: filter === 'sell' }];
  return (
    <>
      <div className="view scroll"><PageTitle title={tb('messages')} />
        <header className="top"><h2 className="disp" style={{ paddingLeft: 6 }}>{tb('messages')}</h2></header>
        <div className="tabs" role="tablist" style={{ marginTop: 12, marginBottom: 8 }}>
          {tabs.map((x) => <Link key={x.k} role="tab" aria-selected={x.on} className={x.on ? 'on' : ''} href={x.href}>{t(x.k)}</Link>)}
        </div>
        {!signedIn ? (
          <div className="empty"><Icon name="chat" size={44} stroke={1.5} /><p>{t('signInText')}</p><Link href="/app/signin?next=/app/inbox" className="btn gm-cta" style={{ marginTop: 12 }}>{(await getTranslations('notifs'))('signInCta')}</Link></div>
        ) : shown.length === 0 ? (
          <div className="empty"><Icon name="chat" size={44} stroke={1.5} /><p><b>{t('inboxEmpty')}</b></p><p className="muted" style={{ fontSize: 13 }}>{t('inboxEmptyText')}</p></div>
        ) : shown.map((r) => {
          const o = lastOffer.get(r.conversation_id);
          const pendingOffer = o && offerState(o) === 'PENDING';
          const un = r.unread > 0;
          return (
            <Link key={r.conversation_id} href={`/app/chat/${r.conversation_id}`} className="list-item" aria-label={un ? `${r.listing_title}, ${t('unread', { n: r.unread })}` : undefined}>
              <div style={{ position: 'relative', flex: 'none' }}>
                {r.other_avatar ? <Avatar path={r.other_avatar} name={r.other_name} size={48} /> : <span className="av" style={{ background: tint(r.other_name) }}>{initial(r.other_name)}</span>}
                <span style={{ position: 'absolute', right: -6, bottom: -4, width: 26, height: 26, borderRadius: 8, overflow: 'hidden', border: '2px solid #fff', background: '#DCE6E3', display: 'block' }}>
                  {r.listing_photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photoUrl(r.listing_photo) ?? ''} alt="" width={26} height={26} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  ) : null}
                </span>
              </div>
              <span className="grow">
                <span style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}><b className="ell">{r.other_name ?? '-'}</b><span className="spn">{r.i_am_seller ? t('tagSell') : t('tagBuy')}</span></span>
                <span className="ell" style={{ fontSize: 13, fontWeight: 500 }}>{r.listing_title}</span>
                <span className="muted ell" style={{ fontSize: 13, ...(un ? { color: 'var(--t)', fontWeight: 700 } : {}) }}>{preview(r)}</span>
              </span>
              {pendingOffer && <span className="stt pending">{tb('offerTag')}</span>}
              {un && <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--p)', flexShrink: 0 }} />}
            </Link>
          );
        })}
      </div>
      <AppNav unread={unread} labels={{ home: ta('navHome'), search: ta('navSearch'), sell: ta('navSell'), chat: ta('navChat'), me: ta('navMe') }} />
    </>
  );
}
