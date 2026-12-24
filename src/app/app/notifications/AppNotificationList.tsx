'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { knownType, safeLink, unreadCount, type Notif } from '@/lib/notifications';

export function AppNotificationList({ initial }: { initial: Notif[] }) {
  const t = useTranslations('notifs');
  const f = useFormatter();
  const router = useRouter();
  const [list, setList] = useState(initial);
  const [err, setErr] = useState('');
  const [now] = useState(() => new Date());
  const unread = unreadCount(list);
  const stamp = () => new Date().toISOString();

  const open = async (n: Notif) => {
    if (!n.read_at) {
      setList((cur) => cur.map((x) => (x.id === n.id ? { ...x, read_at: stamp() } : x)));
      await createClient().from('notifications').update({ read_at: stamp() }).eq('id', n.id); // best effort: navigating matters more
    }
    const to = safeLink(n.link);
    if (to) router.push(/^\/(chat|listing|u)\//.test(to) ? `/app${to}` : to);
  };
  const readAll = async () => {
    setErr('');
    const { error } = await createClient().from('notifications').update({ read_at: stamp() }).is('read_at', null);
    if (error) return setErr(t('error'));
    setList((cur) => cur.map((x) => (x.read_at ? x : { ...x, read_at: stamp() })));
  };

  if (list.length === 0) return <div className="empty"><p>{t('empty')}</p></div>;
  return (
    <div style={{ padding: 16, display: "grid", gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <b style={{ flex: 1 }} data-testid="unread">{unread > 0 ? t('unread', { n: unread }) : t('allRead')}</b>
        {unread > 0 && <button className="chip" onClick={readAll}>{t('markAll')}</button>}
      </div>
      {err && <p className="error" role="alert">{err}</p>}
      {list.map((n) => (
        <button key={n.id} className="list-item" data-testid="notif" data-unread={!n.read_at} onClick={() => open(n)} style={{ textAlign: 'left', alignItems: 'flex-start', gap: 10 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {n.img ? <img src={n.img} alt="" width={48} height={48} style={{ width: 48, height: 48, borderRadius: 10, objectFit: 'cover', flex: '0 0 auto' }} /> : null}
          <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 5, marginTop: 6, flex: '0 0 auto', background: n.read_at ? 'transparent' : 'var(--action, #00C2A8)' }} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontWeight: n.read_at ? 500 : 800 }}>{knownType(n.type) ? t(`types.${n.type}`) : t('types.other')}</span>
            {n.body && <span className="muted" style={{ display: 'block', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{/^pay_(pending|ok|failed)$/.test(n.body) ? t(`bodies.${n.body}`) : n.body}</span>}
            <span className="muted" suppressHydrationWarning style={{ display: 'block', margin: 0, fontSize: 12 }}>{f.relativeTime(new Date(n.created_at), now)}</span>
          </span>
        </button>))}
    </div>
  );
}
