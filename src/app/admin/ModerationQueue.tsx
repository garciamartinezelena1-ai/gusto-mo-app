'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { actionsFor } from '@/lib/trust';
import { Icon } from '@/components/Icon';

export type QueueRow = {
  report_id: string; created_at: string; reason: string; details: string | null; target_type: 'listing' | 'user'; target_id: string;
  target_label: string | null; owner_id: string | null; owner_name: string | null; reporter_name: string | null; open_on_target: number; listing_status: string | null;
};

export function ModerationQueue({ rows }: { rows: QueueRow[] }) {
  const t = useTranslations('admin');
  const sr = useTranslations('safety');
  const f = useFormatter();
  const router = useRouter();
  const [pending, setPending] = useState<{ id: string; action: string } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (id: string, action: string) => {
    setBusy(true); setErr('');
    const { error } = await createClient().rpc('moderate_report', { p_report: id, p_action: action });
    setBusy(false); setPending(null);
    if (error) return setErr(t('error'));
    router.refresh();
  };

  if (rows.length === 0) return <p className="empty">{t('empty')}</p>;
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {err && <p className="error" role="alert">{err}</p>}
      {rows.map((r) => (
        <article key={r.report_id} className="card-box" data-testid="report-row" style={{ display: 'grid', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="pillstat"><Icon name={r.target_type === 'listing' ? 'list' : 'user'} size={14} />&nbsp;{t(r.target_type)}</span>
            <span className="pillstat DECLINED">{sr(`reasons.${r.reason as 'scam'}`)}</span>
            <small className="help">{f.dateTime(new Date(r.created_at), { dateStyle: 'medium', timeStyle: 'short' })}</small>
          </div>
          <b>{r.target_label ?? '-'}</b>
          {r.details && <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{r.details}</p>}
          <span className="help">{t('reportedBy', { name: r.reporter_name ?? '-' })}{r.target_type === 'listing' && <> · {t('seller', { name: r.owner_name ?? '-' })}</>}</span>
          {r.open_on_target > 1 && <span className="help" style={{ color: 'var(--danger)', fontWeight: 700 }}>{t('alsoReported', { n: r.open_on_target })}</span>}
          {pending?.id === r.report_id ? (
            <div style={{ display: 'grid', gap: 8 }}>
              <p style={{ margin: 0 }}>{pending.action === 'ban' ? t('confirmBan', { name: r.owner_name ?? '-' }) : pending.action === 'remove' ? t('confirmRemove') : t('confirmFlag')}</p>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn small" disabled={busy} onClick={() => run(r.report_id, pending.action)}>{t('confirm')}</button>
                <button className="btn small ghost" onClick={() => setPending(null)}>{t('cancel')}</button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {actionsFor(r.target_type).map((a) => (
                <button key={a} className={`btn small ${a === 'dismiss' ? 'ghost' : ''}`} style={a === 'ban' ? { background: 'var(--danger)' } : undefined}
                  onClick={() => (a === 'dismiss' ? run(r.report_id, a) : setPending({ id: r.report_id, action: a }))}>{t(a)}</button>
              ))}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
