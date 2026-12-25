'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { knownType, unreadCount, type Notif } from '@/lib/notifications';
import { appLink } from './appLink';
import { Ico, type IcoName } from '../_b/Ico';

type Row = Notif & { priority?: number | null };
const ICON: Record<string, IcoName> = { new_message: 'chat', new_offer: 'tag', offer_accepted: 'check', offer_declined: 'x', offer_expired: 'clock', counter_offer: 'tag', product_sold: 'bag', new_follower: 'user', shop_update: 'store', boost_expiring: 'bolt', meetup: 'cal', new_review: 'star' };

export function AppNotificationList({ initial }: { initial: Row[] }) {
  const t = useTranslations('notifs');
  const tb = useTranslations('appMe');
  const f = useFormatter();
  const router = useRouter();
  const [list, setList] = useState(initial);
  const [err, setErr] = useState('');
  const unread = unreadCount(list);
  const stamp = () => new Date().toISOString();
  // Browser Back restores this screen from the router cache with the old server data: remember what was read in this session.
  const KEY = 'gm_notif_read';
  const remember = (ids: string[], all = false) => {
    try { const cur = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as { ids?: string[]; all?: string }; sessionStorage.setItem(KEY, JSON.stringify({ ids: [...(cur.ids ?? []), ...ids].slice(-200), all: all ? stamp() : cur.all })); } catch { /* storage unavailable */ }
  };
  useEffect(() => {
    try {
      const cur = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as { ids?: string[]; all?: string };
      const ids = new Set(cur.ids ?? []);
      setList((l) => l.map((x) => (!x.read_at && (ids.has(x.id) || (cur.all && x.created_at <= cur.all)) ? { ...x, read_at: stamp() } : x)));
    } catch { /* storage unavailable */ }
  }, []);

  const open = async (n: Row) => {
    const to = appLink(n.link);
    if (!n.read_at) {
      setList((cur) => cur.map((x) => (x.id === n.id ? { ...x, read_at: stamp() } : x)));
      remember([n.id]);
      // best effort, but give it a moment before leaving: coming back (browser Back) must not show it as unread again
      await Promise.race([
        Promise.resolve(createClient().from('notifications').update({ read_at: stamp() }).eq('id', n.id)).catch(() => {}),
        new Promise((r) => setTimeout(r, 1200)),
      ]);
      router.refresh();
    }
    if (to) router.push(to);
  };
  const readAll = async () => {
    setErr('');
    const { error } = await createClient().from('notifications').update({ read_at: stamp() }).is('read_at', null);
    if (error) return setErr(t('error'));
    setList((cur) => cur.map((x) => (x.read_at ? x : { ...x, read_at: stamp() })));
    remember([], true);
  };

  const pri = list.filter((n) => (n.priority ?? 0) > 0);
  const rest = list.filter((n) => !((n.priority ?? 0) > 0));
  const row = (n: Row) => {
    const p = (n.priority ?? 0) > 0;
    return (
      <button key={n.id} className="list-item" data-testid="notif" data-unread={!n.read_at} onClick={() => open(n)} style={n.read_at ? undefined : { background: '#F2FBF8' }}>
        {n.img
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={n.img} alt="" width={44} height={44} loading="lazy" style={{ width: 44, height: 44, borderRadius: 14, objectFit: 'cover', flexShrink: 0 }} />
          : <span style={{ width: 44, height: 44, borderRadius: 14, background: p ? '#FFF3DC' : 'var(--l)', color: p ? '#8A5A00' : 'var(--b)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Ico name={ICON[n.type] ?? 'bell'} /></span>}
        <span className="grow">
          <b style={{ fontSize: 14, fontWeight: n.read_at ? 600 : 800 }}>{knownType(n.type) ? t(`types.${n.type}`) : t('types.other')}</b>
          {n.body && <span className="muted ell" style={{ fontSize: 13 }}>{/^pay_(pending|ok|failed)$/.test(n.body) ? t(`bodies.${n.body}`) : n.body}</span>}
          <span className="muted" suppressHydrationWarning style={{ fontSize: 11 }}>{f.dateTime(new Date(n.created_at), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
        </span>
        {!n.read_at && <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--p)', flexShrink: 0 }} />}
      </button>
    );
  };
  const hd = (txt: string, color: string) => <p style={{ margin: '14px 16px 6px', fontSize: 12, fontWeight: 700, color, letterSpacing: '.04em', textTransform: 'uppercase' }}>{txt}</p>;

  return (
    <div>
      <p className="sr" data-testid="unread" aria-live="polite">{unread > 0 ? t('unread', { n: unread }) : t('allRead')}</p>
      {unread > 0 && <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '10px 16px 0' }}><button className="chip" style={{ height: 34, fontSize: 12 }} onClick={readAll}>{t('markAll')}</button></div>}
      {err && <p className="error" role="alert" style={{ padding: '0 16px' }}>{err}</p>}
      {list.length === 0 && <div className="empty"><Ico name="bell" size={44} stroke={1.5} /><p>{t('empty')}</p></div>}
      {pri.length > 0 && <>{hd(tb('notifOffers'), '#8A5A00')}{pri.map(row)}</>}
      {rest.length > 0 && <>{hd(tb('notifOther'), 'var(--m)')}{rest.map(row)}</>}
      <Link href="/app" className="list-item" style={{ marginTop: 8 }}>
        <span style={{ width: 44, height: 44, borderRadius: 14, background: '#EEF2F1', color: 'var(--m)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Ico name="truck" /></span>
        <span className="grow"><b style={{ fontSize: 14 }}>{tb('deliverySoon')}</b><span className="muted" style={{ fontSize: 13 }}>{tb('deliverySoonSub')}</span></span>
      </Link>
    </div>
  );
}
