'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { isNative } from '@/lib/native';
import { useFormatter, useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { actionsFor, groupListings, usage, wasPrice, type Action, type MyListing, type TabKey } from '@/lib/mylistings';

type Buyer = { id: string; name: string };
const TABS: TabKey[] = ['active', 'paused', 'sold'];

export function AppMyListings({ initial, limit }: { initial: MyListing[]; limit: number }) {
  const t = useTranslations('mine');
  const f = useFormatter();
  const [inApp, setInApp] = useState(false);
  useEffect(() => setInApp(isNative()), []);
  const [list, setList] = useState(initial);
  const [tab, setTab] = useState<TabKey>('active');
  const [menu, setMenu] = useState<MyListing | null>(null);
  const [soldFor, setSoldFor] = useState<MyListing | null>(null);
  const [buyers, setBuyers] = useState<Buyer[] | null>(null);
  const [removeFor, setRemoveFor] = useState<MyListing | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const groups = useMemo(() => groupListings(list), [list]);
  const u = usage(groups.active.length, limit);
  const money = (c: number) => `₱${f.number(c / 100, { maximumFractionDigits: 0 })}`;
  const patch = (id: string, status: string) => setList((cur) => cur.map((l) => (l.id === id ? { ...l, status } : l)));
  const refreshFeed = () => { fetch('/api/revalidate', { method: 'POST' }).catch(() => {}); };

  const run = async (fn: () => PromiseLike<{ error: { message: string } | null }>, after: () => void) => {
    setBusy(true); setErr('');
    const { error } = await fn();
    setBusy(false);
    if (error) { setErr(error.message.includes('listing_limit_reached') ? t('errLimit') : t('errAction')); return false; }
    after(); refreshFeed(); return true;
  };

  const setStatus = (l: MyListing, status: string) => run(
    async () => createClient().from('listings').update({ status }).eq('id', l.id), () => { patch(l.id, status); setMenu(null); });

  const act = async (l: MyListing, a: Action) => {
    setErr('');
    if (a === 'pause') return setStatus(l, 'paused');
    if (a === 'resume' || a === 'unreserve') return setStatus(l, 'available');
    if (a === 'reserve') return setStatus(l, 'reserved');
    if (a === 'remove') { setMenu(null); setRemoveFor(l); return; }
    if (a === 'sold') {
      setMenu(null); setSoldFor(l); setBuyers(null);
      const db = createClient();
      const { data: convs } = await db.from('conversations').select('buyer_id').eq('listing_id', l.id).limit(200);
      const ids = [...new Set((convs ?? []).map((c) => c.buyer_id as string))];
      const { data: profs } = ids.length ? await db.from('profiles').select('id,display_name').in('id', ids) : { data: [] };
      setBuyers(ids.map((id) => ({ id, name: (profs ?? []).find((p) => p.id === id)?.display_name ?? '—' })));
    }
  };

  const confirmSold = (buyer: string | null) => soldFor && run(
    async () => createClient().rpc('mark_sold', { p_listing: soldFor.id, p_buyer: buyer }), () => { patch(soldFor.id, 'sold'); setSoldFor(null); setTab('sold'); });
  const confirmRemove = () => removeFor && run(
    async () => createClient().rpc('remove_my_listing', { p_listing: removeFor.id }), () => { setList((cur) => cur.filter((l) => l.id !== removeFor.id)); setRemoveFor(null); });

  const rows = groups[tab];
  return (
    <div style={{ padding: 16, display: "grid", gap: 12 }}>
      <div className="card-box" aria-live="polite">
        <b data-testid="usage">{t('usage', { used: u.active, limit: u.limit })}</b>
        <div style={{ height: 6, borderRadius: 3, background: 'var(--bg-bot)', marginTop: 8, overflow: 'hidden' }}>
          <div style={{ width: `${u.percent}%`, height: '100%', background: 'var(--accent, currentColor)' }} />
        </div>
        {u.atLimit && <p className="muted" style={{ margin: '8px 0 0' }}>{t('limitHint')} {!inApp && <Link href="/plans">{t('upgrade')}</Link>}</p>}
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        {TABS.map((k) => (
          <button key={k} className="chip" aria-pressed={tab === k} onClick={() => { setTab(k); setErr(''); }}>
            {t(`tabs.${k}`)} · {groups[k].length}</button>))}
      </div>
      {err && <p className="error" role="alert">{err}</p>}

      {rows.length === 0 ? (
        <div className="empty"><p>{t(`empty.${tab}`)}</p>{tab === 'active' && <Link href="/app/sell" className="btn sm" style={{ textDecoration: 'none' }}>{t('sellCta')}</Link>}</div>
      ) : rows.map((l) => {
        const was = wasPrice(l);
        return (
          <article key={l.id} className="list-row" data-testid="my-listing" style={{ gap: 12, alignItems: 'center' }}>
            <Link href={`/app/listing/${l.id}`} aria-label={`${t('openListing')}: ${l.title}`} style={{ display: 'flex', gap: 12, alignItems: 'center', flex: 1, minWidth: 0, textDecoration: 'none', color: 'inherit' }}>
              <div style={{ width: 56, height: 56, borderRadius: 10, background: l.photo ? `var(--bg-bot) center/cover url(${l.photo})` : 'var(--bg-bot)', flex: '0 0 auto', opacity: l.status === 'sold' ? 0.6 : 1 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.title}</div>
                <div className="muted" style={{ margin: 0 }}>
                  {money(l.price_centavos)}{was && <> <s>{money(was)}</s></>} · <span data-testid="status">{t(`status.${l.status}`)}</span>
                </div>
              </div>
            </Link>
            {actionsFor(l.status).length > 0 && (
              <button className="icon-btn" aria-label={t('actions.more', { title: l.title })} onClick={() => { setErr(''); setMenu(l); }}><Icon name="dots" /></button>)}
          </article>
        );
      })}

      <Sheet open={!!menu} onClose={() => setMenu(null)} title={menu?.title ?? ''}>
        {menu && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {actionsFor(menu.status).map((a) => a === 'edit' ? (
              <Link key={a} href={`/app/listing/${menu.id}/edit`} className="list-row" style={{ textDecoration: 'none', color: 'inherit' }}>
                <Icon name="edit" /><span style={{ flex: 1 }}>{t('actions.edit')}</span></Link>
            ) : (
              <button key={a} className="list-row" disabled={busy} onClick={() => act(menu, a)}>
                <span style={{ flex: 1, textAlign: 'left', color: a === 'remove' ? 'var(--danger, #c0392b)' : undefined }}>{t(`actions.${a}`)}</span></button>
            ))}
            {err && <p className="error" role="alert">{err}</p>}
          </div>)}
      </Sheet>

      <Sheet open={!!soldFor} onClose={() => setSoldFor(null)} title={t('soldTitle')}>
        <p className="muted">{t('soldText')}</p>
        {buyers && buyers.length === 0 && <p className="muted">{t('noChats')}</p>}
        {(buyers ?? []).map((b) => (
          <button key={b.id} className="list-row" disabled={busy} onClick={() => confirmSold(b.id)}><span style={{ flex: 1, textAlign: 'left' }}>{b.name}</span><Icon name="chevron" /></button>))}
        <button className="btn" style={{ marginTop: 8 }} disabled={busy} onClick={() => confirmSold(null)}>{t('soldOutside')}</button>
        {err && <p className="error" role="alert">{err}</p>}
      </Sheet>

      <Sheet open={!!removeFor} onClose={() => setRemoveFor(null)} title={t('removeTitle')}>
        <p className="muted">{t('removeText')}</p>
        <button className="btn" disabled={busy} onClick={confirmRemove}>{t('removeConfirm')}</button>
        {err && <p className="error" role="alert">{err}</p>}
      </Sheet>
    </div>
  );
}
