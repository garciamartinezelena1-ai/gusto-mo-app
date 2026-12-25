'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { REPORT_REASONS, checkReport, type ReportReason } from '@/lib/trust';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

type View = null | 'menu' | 'report' | 'block';

/**
 * Report a listing or a user (reasons from the brief, "Other" opens a free-text box that goes to moderation) and block a user.
 * Available from the listing page and from inside a chat. The database validates every report again.
 */
export function SafetyMenu({ listingId, userId, userName, onBlocked }: { listingId?: string; userId: string; userName: string; onBlocked?: () => void }) {
  const t = useTranslations('safety');
  const router = useRouter();
  const [view, setView] = useState<View>(null);
  const [target, setTarget] = useState<{ type: 'listing' | 'user'; id: string } | null>(null);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const close = () => { setView(null); setTarget(null); setReason(null); setDetails(''); setMsg(null); };
  const requireUser = async () => {
    const { data: { user } } = await createClient().auth.getUser();
    if (!user) router.push(typeof window !== 'undefined' && window.location.pathname.startsWith('/app') ? `/app/signin?next=${encodeURIComponent(window.location.pathname)}` : '/signin');
    return user;
  };
  const start = (type: 'listing' | 'user', id: string) => { setTarget({ type, id }); setReason(null); setDetails(''); setMsg(null); setView('report'); };

  const sendReport = async () => {
    if (!target || !reason) return;
    const check = checkReport(reason, details);
    if (!check.ok) return setMsg({ kind: 'err', text: t('errText') });
    const user = await requireUser(); if (!user) return;
    setBusy(true);
    const { error } = await createClient().from('reports').insert({ reporter_id: user.id, target_type: target.type, target_id: target.id, reason, details: check.details });
    setBusy(false);
    if (error) return setMsg({ kind: 'err', text: error.code === '23505' ? t('already') : t('errSend') });
    setMsg({ kind: 'ok', text: t('sent') });
  };

  const block = async () => {
    const user = await requireUser(); if (!user) return;
    setBusy(true);
    const { error } = await createClient().from('blocks').insert({ blocker_id: user.id, blocked_id: userId });
    setBusy(false);
    if (error && error.code !== '23505') return setMsg({ kind: 'err', text: t('errBlock') });
    close();
    if (onBlocked) onBlocked(); else router.refresh();
  };

  return (
    <>
      <button type="button" className="icon-btn" onClick={() => { setMsg(null); setView('menu'); }} aria-label={t('open')}><Icon name="flag" /></button>

      <Sheet open={view === 'menu'} onClose={close} title={t('menuTitle')}>
        <div>
          {listingId && <button className="list-row" onClick={() => start('listing', listingId)}><Icon name="flag" size={20} /><span style={{ flex: 1 }}>{t('reportListing')}</span></button>}
          <button className="list-row" onClick={() => start('user', userId)}><Icon name="user" size={20} /><span style={{ flex: 1 }}>{t('reportUser')}</span></button>
          <button className="list-row" style={{ color: 'var(--danger)' }} onClick={() => { setMsg(null); setView('block'); }}><Icon name="x" size={20} /><span style={{ flex: 1 }}>{t('blockUser')}</span></button>
        </div>
      </Sheet>

      <Sheet open={view === 'report'} onClose={close} title={t('reportTitle')}>
        <div style={{ display: 'grid', gap: 12 }}>
          {msg?.kind === 'ok' ? (
            <>
              <p role="status">{msg.text}</p>
              <button className="btn" onClick={close}>{t('close')}</button>
            </>
          ) : (
            <>
              <div role="radiogroup" aria-label={t('reportTitle')}>
                {REPORT_REASONS.map((r) => (
                  <button key={r} type="button" role="radio" aria-checked={reason === r} className="list-row" onClick={() => { setReason(r); setMsg(null); }}
                    style={{ fontWeight: reason === r ? 800 : 600 }}>
                    <span style={{ flex: 1 }}>{t(`reasons.${r}`)}</span>{reason === r && <Icon name="check" size={20} />}
                  </button>
                ))}
              </div>
              {reason && (
                <div className="field">
                  <label htmlFor="rep-details">{reason === 'other' ? t('otherLabel') : t('detailsLabel')}</label>
                  <textarea id="rep-details" className="input" rows={3} maxLength={1000} value={details} placeholder={reason === 'other' ? t('otherPh') : ''} onChange={(e) => setDetails(e.target.value)} />
                </div>
              )}
              {msg?.kind === 'err' && <p className="error" role="alert">{msg.text}</p>}
              <button className="btn" disabled={!reason || busy} onClick={sendReport}>{t('send')}</button>
            </>
          )}
        </div>
      </Sheet>

      <Sheet open={view === 'block'} onClose={close} title={t('blockTitle', { name: userName })}>
        <div style={{ display: 'grid', gap: 14 }}>
          <p>{t('blockText')}</p>
          {msg?.kind === 'err' && <p className="error" role="alert">{msg.text}</p>}
          <button className="btn" style={{ background: 'var(--danger)' }} disabled={busy} onClick={block}>{t('blockConfirm')}</button>
        </div>
      </Sheet>
    </>
  );
}
