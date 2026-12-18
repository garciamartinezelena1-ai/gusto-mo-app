'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Sheet } from '@/components/Sheet';

type Method = { id: string; label: string; account_name: string; account_number: string; note: string | null };
type Req = { id: string; ref: string; amount_centavos: number; plan: string; submitted: boolean };

/** Manual payment (GCash / bank): shows the owner's accounts, a reference code and the amount copied from the server. */
export function PayPanel({ plan, planName, onClose }: { plan: string | null; planName: string; onClose: () => void }) {
  const t = useTranslations('pay');
  const f = useFormatter();
  const [req, setReq] = useState<Req | null>(null);
  const [methods, setMethods] = useState<Method[] | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState('');
  const [admin, setAdmin] = useState(false);

  useEffect(() => {
    if (!plan) return;
    let live = true;
    setReq(null); setMethods(null); setMsg(null); setNote('');
    (async () => {
      const db = createClient();
      const { data: m } = await db.from('payment_methods').select('id,label,account_name,account_number,note').eq('active', true).order('sort').order('created_at');
      if (!live) return;
      setMethods((m as Method[] | null) ?? []);
      if (!m?.length) { const { data: a } = await db.rpc('is_admin'); if (live) setAdmin(a === true); return; }
      const { data, error } = await db.rpc('request_manual_payment', { p_plan: plan });
      if (!live) return;
      if (error) return setMsg({ ok: false, text: error.message.includes('too_many_pending') ? t('tooMany') : t('error') });
      const r = (data as Req[] | null)?.[0] ?? null;
      setReq(r);
      if (r?.submitted) setMsg({ ok: true, text: t('pendingSent') });
    })();
    return () => { live = false; };
  }, [plan, t]);

  const money = (c: number) => f.number(c / 100, { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });
  const copy = async (text: string) => { try { await navigator.clipboard?.writeText(text); setCopied(text); setTimeout(() => setCopied(''), 1500); } catch { /* ignore */ } };
  const paid = async () => {
    if (!req) return;
    setBusy(true);
    const { error } = await createClient().rpc('mark_payment_sent', { p_payment: req.id, p_note: note });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: t('error') });
    setReq({ ...req, submitted: true }); setMsg({ ok: true, text: t('sent') });
  };

  return (
    <Sheet open={!!plan} onClose={onClose} title={t('title', { plan: planName })}>
      <div style={{ display: 'grid', gap: 12 }}>
        {methods === null && <p className="help" role="status">…</p>}
        {methods?.length === 0 && <p className="error" role="status">{t('noMethods')}</p>}
        {methods?.length === 0 && admin && <Link href="/admin/payments" className="btn" style={{ textDecoration: 'none' }}>{t('addMine')}</Link>}
        {req && (
          <>
            <div className="card-box" style={{ display: 'grid', gap: 4 }}>
              <span className="help" style={{ margin: 0 }}>{t('amount')}</span>
              <b style={{ fontSize: 24 }}>{money(req.amount_centavos)}</b>
              <span className="help" style={{ margin: '8px 0 0' }}>{t('ref')}</span>
              <button type="button" className="chip" style={{ justifySelf: 'start', fontWeight: 800, letterSpacing: 1 }} onClick={() => copy(req.ref)} aria-label={`${t('copy')} ${req.ref}`}>{req.ref} · {copied === req.ref ? t('copied') : t('copy')}</button>
            </div>
            <p className="help" style={{ whiteSpace: 'pre-line', margin: 0 }}>{t('howTo', { amount: money(req.amount_centavos), ref: req.ref })}</p>
            <b>{t('methods')}</b>
            {methods?.map((m) => (
              <div key={m.id} className="card-box" style={{ display: 'grid', gap: 2 }}>
                <b>{m.label}</b>
                <span>{m.account_name}</span>
                <button type="button" className="chip" style={{ justifySelf: 'start' }} onClick={() => copy(m.account_number)}>{m.account_number} · {copied === m.account_number ? t('copied') : t('copy')}</button>
                {m.note && <span className="help" style={{ margin: 0 }}>{m.note}</span>}
              </div>
            ))}
            {!req.submitted && (
              <>
                <input className="input" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('note')} aria-label={t('note')} />
                <button type="button" className="btn" style={{ height: 52 }} disabled={busy} onClick={paid}>{t('paid')}</button>
              </>
            )}
          </>
        )}
        {msg && <p className={msg.ok ? 'help' : 'error'} role="status" style={{ margin: 0 }}>{msg.text}</p>}
        <button type="button" className="btn ghost" onClick={onClose}>{t('close')}</button>
      </div>
    </Sheet>
  );
}
