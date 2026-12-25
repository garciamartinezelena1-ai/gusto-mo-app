'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Ico } from '../../_b/Ico';
import { initial, tint } from '../../_b/tint';

export type FollowedShop = { id: string; name: string; logo: string | null; town: string | null; avg: number | null; n: number };

export function FollowingList({ userId, initial: first }: { userId: string; initial: FollowedShop[] }) {
  const t = useTranslations('appMe');
  const ta = useTranslations('app');
  const list = first;
  const [off, setOff] = useState<Set<string>>(new Set());
  const [err, setErr] = useState('');
  const busy = useRef(new Set<string>()); // a fast double tap must not send follow and unfollow at once
  const toggle = async (s: FollowedShop) => {
    if (busy.current.has(s.id)) return;
    busy.current.add(s.id); setErr('');
    const db = createClient();
    const following = !off.has(s.id);
    let error: unknown = null;
    try { ({ error } = following ? await db.from('shop_follows').delete().eq('user_id', userId).eq('shop_id', s.id) : await db.from('shop_follows').insert({ user_id: userId, shop_id: s.id })); } catch (e) { error = e; }
    busy.current.delete(s.id);
    if (error) return setErr(t('actionErr'));
    setOff((cur) => { const n = new Set(cur); if (following) n.add(s.id); else n.delete(s.id); return n; });
  };
  if (list.length === 0) return <div className="empty"><Ico name="store" size={44} stroke={1.5} /><p><b>{t('noFollowing')}</b></p><p className="muted" style={{ fontSize: 13 }}>{t('noFollowingText')}</p><Link href="/app" className="btn gm-cta">{t('explore')}</Link></div>;
  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
      {err && <p className="error" role="alert">{err}</p>}
      {list.map((s) => {
        const following = !off.has(s.id);
        return (
          <div key={s.id} className="box" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Link href={`/app/shop/${s.id}`} style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
              <span className="av" style={{ width: 52, height: 52, borderRadius: 16, background: s.logo ? `url(${s.logo}) center/cover` : tint(s.name), color: '#fff', fontSize: 20 }}>{s.logo ? '' : initial(s.name)}</span>
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <b className="ell">{s.name}</b>
                <span className="muted ell" style={{ fontSize: 12 }}>{[s.town, s.avg ? `★ ${s.avg}` : null, ta('shopProducts', { n: s.n })].filter(Boolean).join(' · ')}</span>
                <span><span className="bzb">BUSINESS</span></span>
              </span>
            </Link>
            <button className={`chip ${following ? 'sel' : ''}`} onClick={() => toggle(s)}>{following ? t('followingBtn') : t('follow')}</button>
          </div>
        );
      })}
    </div>
  );
}
