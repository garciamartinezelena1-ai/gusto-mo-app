'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';

export type Method = { id: string; label: string; account_name: string; account_number: string; note: string | null; active: boolean };
export type Pending = { id: string; created_at: string; proof_submitted_at: string | null; plan: string; amount_centavos: number; ref: string; note: string | null; user_id: string; user_name: string | null };

export function PaymentsAdmin({ methods, pending }: { methods: Method[]; pending: Pending[] }) {
  const t = useTranslations('pay');
  const tp = useTranslations('plans');
  const f = useFormatter();
  const router = useRouter();
  const [label, setLabel] = useState(''); const [name, setName] = useState(''); const [num, setNum] = useState(''); const [note, setNote] = useState('');
  const [ask, setAsk] = useState<{ id: string; action: 'confirm' | 'reject' } | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const money = (c: number) => f.number(c / 100, { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });

  const run = async (fn: () => PromiseLike<{ error: unknown }>) => {
    setBusy(true); setErr('');
    const { error } = await fn();
    setBusy(false); setAsk(null);
    if (error) return setErr(t('aErr'));
    router.refresh();
  };
  const add = () => run(async () => {
    const r = await createClient().from('payment_methods').insert({ label: label.trim(), account_name: name.trim(), account_number: num.trim(), note: note.trim() || null });
    if (!r.error) { setLabel(''); setName(''); setNum(''); setNote(''); }
    return r;
  });
  const valid = label.trim().length >= 2 && name.trim().length >= 2 && num.trim().length >= 3;

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      {err && <p className="error" role="alert">{err}</p>}
      <section className="card-box" style={{ display: 'grid', gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{t('aMethods')}</h2>
        <p className="help" style={{ margin: 0 }}>{t('aMethodsHelp')}</p>
        {methods.length === 0 && <p className="error" style={{ margin: 0 }}>{t('aNoMethods')}</p>}
        {methods.map((m) => (
          <div key={m.id} style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between' }} data-testid="pay-method">
            <span><b>{m.label}</b> · {m.account_name} · {m.account_number}</span>
            <button type="button" className="btn small ghost" disabled={busy} onClick={() => run(async () => createClient().from('payment_methods').delete().eq('id', m.id))}>{t('aDelete')}</button>
          </div>
        ))}
        <input className="input" maxLength={40} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t('aLabel')} aria-label={t('aLabel')} />
        <input className="input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={t('aName')} aria-label={t('aName')} />
        <input className="input" maxLength={40} inputMode="tel" value={num} onChange={(e) => setNum(e.target.value)} placeholder={t('aNumber')} aria-label={t('aNumber')} />
        <input className="input" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('aNote')} aria-label={t('aNote')} />
        <button type="button" className="btn" disabled={busy || !valid} onClick={add}>{t('aAdd')}</button>
      </section>

      <section style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{t('aPending')}</h2>
        {pending.length === 0 && <p className="empty">{t('aEmpty')}</p>}
        {pending.map((p) => (
          <article key={p.id} className="card-box" style={{ display: 'grid', gap: 6 }} data-testid="pay-pending">
            <b>{p.user_name ?? '—'} · {tp(`names.${p.plan as 'plus'}`)} · {money(p.amount_centavos)}</b>
            <span>Ref: <b>{p.ref}</b></span>
            <span className="help" style={{ margin: 0 }}>{p.proof_submitted_at ? `${t('aSubmitted')} · ${f.dateTime(new Date(p.proof_submitted_at), { dateStyle: 'medium', timeStyle: 'short' })}` : t('aWaiting')}</span>
            {p.note && <span className="help" style={{ margin: 0 }}>“{p.note}”</span>}
            {ask?.id === p.id ? (
              <div style={{ display: 'grid', gap: 8 }}>
                <p style={{ margin: 0 }}>{ask.action === 'confirm' ? t('aConfirmQ', { amount: money(p.amount_centavos), ref: p.ref, plan: tp(`names.${p.plan as 'plus'}`) }) : t('aRejectQ')}</p>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn small" disabled={busy} onClick={() => run(async () => createClient().rpc('admin_resolve_payment', { p_payment: p.id, p_action: ask.action }))}>{t('aYes')}</button>
                  <button className="btn small ghost" onClick={() => setAsk(null)}>{t('aNo')}</button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn small" onClick={() => setAsk({ id: p.id, action: 'confirm' })}>{t('aConfirm')}</button>
                <button className="btn small ghost" onClick={() => setAsk({ id: p.id, action: 'reject' })}>{t('aReject')}</button>
              </div>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
