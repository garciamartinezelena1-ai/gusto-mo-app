'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Ico } from '../../_b/Ico';
import { initial, tint } from '../../_b/tint';
import '../../_b/b.css';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { AppSheet as Sheet } from '../../AppSheet';
import { SafetyMenu } from '@/components/SafetyMenu';
import { formatPeso } from '@/lib/money';
import { reencode } from '@/lib/image';
import { PageTitle } from '../../_a/PageTitle';
import {
  QUICK_REPLIES, discountPercent, effectiveStatus, isOpenForChat, mergeById, offerActions, parsePesos,
  type Meetup, type Message, type Offer, type Role,
} from '@/lib/chat';

type Listing = { id: string; title: string; price_centavos: number; status: string; seller_id: string; sold_to: string | null; photo: string | null };
type Sheets = null | 'offer' | 'counter' | 'meetup' | 'sold' | 'rate' | 'first';

/**
 * Realtime chat. Writes go through row-level security (text) or server functions (offers, meetups, sold); after every
 * action the screen refetches, so it stays correct even when the realtime socket drops (a poll also runs while it is down).
 */
export function AppChatRoom(props: {
  me: string; convId: string; role: Role; otherId: string; otherName: string; otherAvatar?: string | null; otherRating?: { avg: number; count: number } | null; otherPlace?: string | null; listing: Listing; reviewed: boolean;
  initial: { messages: Message[]; offers: Offer[]; meetups: Meetup[] };
}) {
  const { me, convId, role, otherName } = props;
  const t = useTranslations('chat');
  const tb = useTranslations('appMe');
  const ta = useTranslations('appAudit');
  const rootRef = useRef<HTMLDivElement>(null);
  // On-screen keyboard: lift the composer above it (the page itself never resizes inside the fixed app shell).
  useEffect(() => {
    const vv = window.visualViewport; const el = rootRef.current;
    if (!vv || !el) return;
    const fit = () => {
      const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      el.style.setProperty('--kb', `${kb}px`); el.classList.toggle('kb', kb > 80);
      if (kb > 80) window.requestAnimationFrame(() => document.querySelector('.achat .msgs')?.lastElementChild?.scrollIntoView({ block: 'end' }));
    };
    vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit();
    return () => { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); };
  }, []);
  const fmt = useFormatter();
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [messages, setMessages] = useState(props.initial.messages);
  const [offers, setOffers] = useState(props.initial.offers);
  const [meetups, setMeetups] = useState(props.initial.meetups);
  const [listing, setListing] = useState(props.listing);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');
  const [sheet, setSheet] = useState<Sheets>(null);
  const [live, setLive] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);
  const reviewed = useRef(props.reviewed);
  const open = isOpenForChat(listing.status);
  const price = (c: number) => formatPeso(c);

  const refresh = useCallback(async () => {
    const [m, o, mt, l] = await Promise.all([
      supabase.from('messages').select('*').eq('conversation_id', convId).order('created_at', { ascending: false }).limit(300),
      supabase.from('offers').select('*').eq('conversation_id', convId).order('created_at', { ascending: true }).limit(200),
      supabase.from('meetups').select('*').eq('conversation_id', convId).order('created_at', { ascending: true }).limit(200),
      supabase.from('listings').select('id,title,price_centavos,status,seller_id,sold_to').eq('id', props.listing.id).maybeSingle(),
    ]);
    if (m.data) setMessages((cur) => mergeById(cur, m.data as Message[]));
    if (o.data) setOffers((cur) => mergeById(cur, o.data as Offer[]));
    if (mt.data) setMeetups((cur) => mergeById(cur, mt.data as Meetup[]));
    if (l.data) setListing((cur) => ({ ...cur, ...(l.data as Partial<Listing>) }));
  }, [supabase, convId, props.listing.id]);

  // realtime + fallbacks (poll while the socket is down, refetch when the app comes back to the foreground)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const soon = () => { if (timer) clearTimeout(timer); timer = setTimeout(refresh, 150); };
    const ch = supabase.channel(`chat-${convId}`);
    for (const table of ['messages', 'offers', 'meetups'] as const) {
      ch.on('postgres_changes', { event: '*', schema: 'public', table, filter: `conversation_id=eq.${convId}` }, soon);
    }
    ch.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'listings', filter: `id=eq.${props.listing.id}` }, soon);
    ch.subscribe((status) => setLive(status === 'SUBSCRIBED'));
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    const poll = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 12000);
    return () => { if (timer) clearTimeout(timer); clearInterval(poll); document.removeEventListener('visibilitychange', onVisible); supabase.removeChannel(ch); };
  }, [supabase, convId, props.listing.id, refresh]);

  // mark incoming messages as read
  const unreadFromOther = messages.some((m) => m.sender_id !== me && !m.read_at);
  // NB: a supabase query builder only sends the request when awaited / .then()-ed, so this must not be fire-and-forget without .then.
  useEffect(() => {
    if (!unreadFromOther) return;
    supabase.rpc('mark_read', { p_conversation: convId }).then(({ error }) => { if (!error) router.refresh(); }); // refresh: header dot + inbox badges
  }, [unreadFromOther, supabase, convId, router]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [messages.length, offers.length, meetups.length]);

  // rating prompt shortly after the buyer's purchase
  useEffect(() => {
    if (listing.status === 'sold' && listing.sold_to === me && !reviewed.current) {
      try { if (sessionStorage.getItem(`gm_rate_${listing.id}`)) return; } catch { /* storage unavailable */ }
      const id = setTimeout(() => setSheet((s) => s ?? 'rate'), 1500);
      return () => clearTimeout(id);
    }
  }, [listing.status, listing.sold_to, listing.id, me]);

  const [reserving, setReserving] = useState(false);
  const toggleReserve = async () => {
    if (reserving) return;
    setReserving(true); setErr('');
    const status = listing.status === 'reserved' ? 'available' : 'reserved';
    // .select() makes the database tell us which row really changed (an update that matches no row is not an error by itself)
    const { data, error } = await supabase.from('listings').update({ status }).eq('id', listing.id).select('status').maybeSingle();
    setReserving(false);
    if (error || !data) return setErr(error?.message.includes('listing_limit_reached') ? t('errLimit') : t('errAction'));
    setListing((cur) => ({ ...cur, status: data.status as string }));
    fetch('/api/revalidate', { method: 'POST' }).catch(() => {}); router.refresh();
  };

  const running = useRef(false); // one action at a time: a double tap on Accept / Send offer / Mark as sold must not run it twice
  const run = async (fn: () => PromiseLike<{ error: unknown }>) => {
    if (running.current) return false;
    running.current = true;
    setErr('');
    try {
      const { error } = await fn();
      if (error) { setErr(t('errAction')); return false; }
      await refresh();
      return true;
    } catch { setErr(t('errAction')); return false; } finally { running.current = false; }
  };

  const sendText = async (body: string) => {
    const b = body.trim();
    if (!b || sending || !open) return;
    setSending(true);
    const ok = await run(() => supabase.from('messages').insert({ conversation_id: convId, sender_id: me, kind: 'text', body: b }));
    setSending(false);
    if (ok) setText('');
  };

  const [photoBusy, setPhotoBusy] = useState(false);
  const sendPhoto = async (file: File | undefined) => {
    if (!file || photoBusy || !open) return;
    setPhotoBusy(true); setErr('');
    try {
      const path = `${convId}/${me}/${crypto.randomUUID()}.jpg`;
      const up = await supabase.storage.from('chat-photos').upload(path, await reencode(file, 1280), { contentType: 'image/jpeg' });
      if (up.error) throw up.error;
      await run(() => supabase.from('messages').insert({ conversation_id: convId, sender_id: me, kind: 'text', body: '📷', image_path: path }));
    } catch { setErr(t('photoErr')); }
    setPhotoBusy(false);
  };

  const offerById = (id: string | null) => offers.find((o) => o.id === id);
  const meetById = (id: string | null) => meetups.find((m) => m.id === id);
  const time = (iso: string) => fmt.dateTime(new Date(iso), { hour: '2-digit', minute: '2-digit' });
  const dayLabel = (iso: string) => fmt.dateTime(new Date(iso), { dateStyle: 'medium', timeStyle: 'short' });
  const respond = (offerId: string, action: 'accept' | 'decline' | 'cancel') => run(() => supabase.rpc('respond_to_offer', { p_offer: offerId, p_action: action }));

  const pendingCounterTarget = offers.filter((o) => effectiveStatus(o) === 'PENDING' && offerActions(o, me).counter).at(-1);
  const canRate = listing.status === 'sold' && listing.sold_to === me && !reviewed.current;
  const stCls = listing.status === 'sold' ? 'failed' : listing.status === 'reserved' ? 'pending' : 'paid';
  const sellerIsMe = role === 'seller';
  return (
    <div className="achat" ref={rootRef}>
      <PageTitle title={otherName || props.listing.title} />
      <header className="top">
        <button type="button" className="ib" aria-label={tb('back')} onClick={() => (window.history.length > 1 ? router.back() : router.push('/app/inbox'))}><Icon name="back" size={22} /></button>
        <Link href={`/app/u/${props.otherId}`} className="chead" aria-label={t('viewProfile')}>
          {props.otherAvatar ? <Avatar path={props.otherAvatar} name={otherName} size={40} /> : <span className="av" style={{ background: tint(otherName), width: 40, height: 40, fontSize: 16 }}>{initial(otherName)}</span>}
          <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <b className="ell">{otherName || tb('unnamed')}</b>
            <span className="muted ell" style={{ fontSize: 12 }}>
              {sellerIsMe ? tb('buyerInterested') : <>{props.otherRating ? <><Ico name="star" size={12} style={{ verticalAlign: -1 }} /> {props.otherRating.avg} ({props.otherRating.count})</> : tb('noRatingYet')}{props.otherPlace ? ` · ${props.otherPlace}` : ''}</>}
            </span>
          </span>
        </Link>
        <SafetyMenu listingId={props.listing.id} userId={props.otherId} userName={otherName} onBlocked={() => router.push('/app/inbox')} />
      </header>
      {!live && <p className="muted" role="status" style={{ fontSize: 13, textAlign: 'center', padding: '4px 0', background: '#EEF4F2' }}>{t('offline')}</p>}
      <div className="strip" style={{ background: 'none', border: 0, padding: '10px 12px 0', alignItems: 'stretch' }}>
        <Link href={`/app/listing/${listing.id}`} className="ctx" style={{ flex: 1, margin: 0, minWidth: 0 }}>
          <span style={{ width: 46, height: 46, borderRadius: 10, overflow: 'hidden', flexShrink: 0, background: '#DCE6E3', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {listing.photo ? <img src={listing.photo} alt="" width={44} height={44} decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Icon name="list" size={22} />}
          </span>
          <span style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <span className="ell" style={{ fontSize: 13 }}>{listing.title}</span>
            <b className="disp">{price(listing.price_centavos)}</b>
          </span>
          <span className={`stt ${stCls}`}>{t(`status.${listing.status}`)}</span>
        </Link>
        {open && role === 'buyer' && <button className="btn" style={{ width: 88, height: 'auto', flexDirection: 'column', gap: 4, fontSize: 13, borderRadius: 16 }} onClick={() => setSheet('offer')}><Ico name="tag" size={20} />{t('makeOffer')}</button>}
      </div>

      <div className="msgs view scroll" role="log" aria-live="polite">
        <div className="safe"><Icon name="shield" size={16} />{tb('safeNote')}</div>
        {listing.status === 'sold' && <div className="sys" style={{ color: '#9B2C12', background: '#FDECE6' }}>{tb('itemSold')}</div>}
        {messages.map((m) => {
          const mine = m.sender_id === me;
          if (m.kind === 'offer') {
            const o = offerById(m.ref_id);
            return o ? <OfferCard key={m.id} offer={o} me={me} t={t} tb={tb} price={price} listing={listing} buyerName={sellerIsMe ? otherName : ''} when={dayLabel(o.expires_at)}
              onAccept={() => respond(o.id, 'accept')} onDecline={() => respond(o.id, 'decline')} onCancel={() => respond(o.id, 'cancel')} onCounter={() => setSheet('counter')} onMeetup={() => setSheet('meetup')} /> : null;
          }
          if (m.kind === 'meetup') {
            const mt = meetById(m.ref_id);
            return mt ? <MeetupCard key={m.id} meetup={mt} mine={mine} me={me} t={t} when={dayLabel(mt.scheduled_at)}
              onAnswer={(a) => run(() => supabase.rpc('respond_meetup', { p_meetup: mt.id, p_action: a }))} /> : null;
          }
          if (m.kind === 'system') return <div key={m.id} className="sys">{m.body}</div>;
          if (m.deleted_at) return <div key={m.id} className={`msg ${mine ? 'me' : 'them'}`} style={{ fontStyle: 'italic', opacity: 0.7 }}>{t('deleted')}</div>;
          return <div key={m.id} className={`msg ${mine ? 'me' : 'them'}`}>{m.image_path ? <ChatImage path={m.image_path} alt={t('photoAlt')} /> : m.body}<small>{time(m.created_at)}{mine && <> · <button type="button" data-testid="del-msg" onClick={() => { if (window.confirm(t('deleteConfirm'))) run(() => supabase.rpc('delete_message', { p_message: m.id })); }} style={{ background: 'none', border: 0, color: 'inherit', textDecoration: 'underline', font: 'inherit', padding: 0, cursor: 'pointer' }}>{t('delete')}</button></>}</small></div>;
        })}
        <div ref={endRef} />
      </div>

      {err && <p className="error" role="alert" style={{ padding: '4px 14px' }}>{err}</p>}
      {open ? (
        <>
          <div className="row quick" aria-label={ta('quickReplies')} style={{ paddingBottom: 8 }}>
            <button type="button" className="chip sel" onClick={() => setSheet('meetup')}><Ico name="cal" size={16} />{t('meetup')}</button>
            {sellerIsMe && <button type="button" className="chip sel" onClick={() => setSheet('sold')}><Ico name="check" size={16} />{t('markSold')}</button>}
            {sellerIsMe && <button type="button" className="chip" disabled={reserving} onClick={toggleReserve}>{listing.status === 'reserved' ? t('unreserve') : t('reserve')}</button>}
            {QUICK_REPLIES[role].map((q) => <button key={q} type="button" className="chip" onClick={() => sendText(q)} disabled={sending}>{q}</button>)}
          </div>
          <form className="acomposer" onSubmit={(e) => { e.preventDefault(); sendText(text); }}>
            <label className="ib" style={{ flex: 'none', cursor: 'pointer', opacity: photoBusy ? 0.5 : 1 }} aria-label={t('sendPhoto')}>
              <Icon name="cam" />
              <input type="file" accept="image/*" style={{ display: 'none' }} disabled={photoBusy} onChange={(e) => { sendPhoto(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            <input className="txt" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder={t('placeholder')} aria-label={t('placeholder')} enterKeyHint="send" autoComplete="off" />
            <button className="asend" disabled={sending || !text.trim()} aria-label={t('send')}><Icon name="send" size={20} /></button>
          </form>
        </>
      ) : (
        <div style={{ padding: '10px 16px 16px', background: '#fff', borderTop: '1px solid var(--line)', display: 'grid', gap: 8 }}>
          <p className="muted" style={{ textAlign: 'center', margin: 0 }}>{listing.status === 'sold' ? t('soldBanner') : t('unavailable')}</p>
          {canRate && <button className="btn" onClick={() => setSheet('rate')}><Ico name="star" size={18} />{tb('gotIt')}</button>}
        </div>
      )}

      <AmountSheet open={sheet === 'offer' || sheet === 'counter'} counter={sheet === 'counter'} listing={listing} base={pendingCounterTarget?.offer_price_centavos ?? 0} t={t} tb={tb} price={price} onClose={() => setSheet(null)}
        onSubmit={async (centavos, note) => {
          const ok = sheet === 'counter' && pendingCounterTarget
            ? await run(() => supabase.rpc('respond_to_offer', { p_offer: pendingCounterTarget.id, p_action: 'counter', p_amount_centavos: centavos }))
            : await run(() => supabase.rpc('create_offer', { p_listing: listing.id, p_amount_centavos: centavos, p_message: note || null }));
          if (ok) setSheet(null);
        }} />
      <MeetupSheet open={sheet === 'meetup'} t={t} onClose={() => setSheet(null)}
        onSubmit={async (place, whenIso) => { const ok = await run(() => supabase.rpc('propose_meetup', { p_conversation: convId, p_place: place, p_when: whenIso })); if (ok) setSheet(null); }} />
      <Sheet open={sheet === 'sold'} onClose={() => setSheet(null)} title={t('soldTitle', { name: otherName })}>
        <div style={{ display: 'grid', gap: 14 }}>
          <p>{t('soldText', { name: otherName })}</p>
          <button className="btn" onClick={async () => {
            const ok = await run(() => supabase.rpc('mark_sold', { p_listing: listing.id, p_buyer: props.otherId }));
            if (!ok) return setSheet(null);
            const { data } = await supabase.from('profiles').select('sold_count').eq('id', me).maybeSingle();
            setSheet(data?.sold_count === 1 ? 'first' : null);
          }}>{t('soldConfirm')}</button>
        </div>
      </Sheet>
      <Sheet open={sheet === 'first'} onClose={() => setSheet(null)} title={t('firstSaleTitle')}>
        <div style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
          <span style={{ justifySelf: 'center', width: 72, height: 72, borderRadius: 24, background: 'linear-gradient(145deg,var(--p),var(--b))', color: '#fff', display: 'grid', placeItems: 'center' }}><Icon name="star" size={36} /></span>
          <p>{t('firstSaleText')}</p><button className="btn" onClick={() => setSheet(null)}>{t('great')}</button>
        </div>
      </Sheet>
      <RateSheet open={sheet === 'rate'} name={otherName} t={t}
        onClose={() => { try { sessionStorage.setItem(`gm_rate_${listing.id}`, '1'); } catch { /* ignore */ } setSheet(null); }}
        onSubmit={async (stars, body) => {
          const ok = await run(() => supabase.from('reviews').insert({ author_id: me, subject_user_id: listing.seller_id, listing_id: listing.id, stars, body: body || null }));
          if (ok) { reviewed.current = true; setSheet(null); }
        }} />
    </div>
  );
}

/* ---------------------------------------------------------------- cards */
type T = ReturnType<typeof useTranslations<'chat'>>;
type TB = ReturnType<typeof useTranslations<'appMe'>>;
const STT: Record<string, string> = { PENDING: 'pending', ACCEPTED: 'paid', DECLINED: 'failed', COUNTERED: 'credit', EXPIRED: 'refunded', CANCELLED: 'refunded' };

function OfferCard({ offer, me, t, tb, price, listing, buyerName, when, onAccept, onDecline, onCancel, onCounter, onMeetup }: {
  offer: Offer; me: string; t: T; tb: TB; price: (c: number) => string; listing: Listing; buyerName: string; when: string;
  onAccept: () => void; onDecline: () => void; onCancel: () => void; onCounter: () => void; onMeetup: () => void;
}) {
  const status = effectiveStatus(offer);
  const act = offerActions(offer, me);
  const iAmSeller = offer.seller_id === me;
  const fromMe = (offer.made_by === 'buyer') !== iAmSeller;
  const who = offer.made_by === 'seller' ? (iAmSeller ? tb('ofCounterMine') : tb('ofCounterSeller')) : iAmSeller ? tb('ofFromBuyer', { name: buyerName || tb('buyer') }) : tb('ofMine');
  const soldOut = listing.status === 'sold' && status === 'PENDING';
  return (
    <div className={`ocard ${fromMe ? 'me' : 'them'}${status === 'ACCEPTED' ? ' acc' : ''}`} data-testid="offer-card">
      <div className="oh">
        <span style={{ width: 40, height: 40, borderRadius: 10, overflow: 'hidden', flexShrink: 0, background: '#DCE6E3' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {listing.photo && <img src={listing.photo} alt="" width={44} height={44} decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
        </span>
        <span style={{ flex: 1, minWidth: 0 }}><span className="ell" style={{ fontSize: 12, display: 'block' }}>{listing.title}</span><s className="muted" style={{ fontSize: 12 }}>{price(offer.original_price_centavos)}</s></span>
        <span className={`stt ${STT[status] ?? 'refunded'}`}>{soldOut ? t('status.sold') : tb(`offerSt.${status}`)}</span>
      </div>
      <div className="ob">
        <span className="muted" style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}><Ico name="tag" size={14} />{who}</span>
        <b className="disp" style={{ fontSize: 26 }}>{price(offer.offer_price_centavos)}</b>
        <span className="muted" style={{ fontSize: 12 }}>{t('below', { n: discountPercent(offer.offer_price_centavos, offer.original_price_centavos) })}</span>
        {offer.message && <span style={{ fontSize: 13, color: '#3E504C' }}>“{offer.message}”</span>}
        {status === 'PENDING' && !soldOut && <span className="muted" style={{ fontSize: 11 }}>{tb('expires', { when })}</span>}
        {act.accept && (
          <>
            <button className="btn" onClick={onAccept}>{t('accept')} {price(offer.offer_price_centavos)}</button>
            <div className="two"><button className="btn ghost" onClick={onDecline}>{t('decline')}</button><button className="btn ghost" onClick={onCounter}>{t('counter')}</button></div>
          </>
        )}
        {act.cancel && <button className="chip" style={{ height: 36, fontSize: 13, justifyContent: 'center' }} onClick={onCancel}>{t('cancelOffer')}</button>}
        {status === 'ACCEPTED' && (
          <>
            <div style={{ background: 'var(--l)', borderRadius: 10, padding: '8px 10px', fontSize: 12, color: 'var(--bb)' }}>{t('acceptedNote')}</div>
            <button className="btn ghost" onClick={onMeetup}><Ico name="cal" size={16} />{t('meetup')}</button>
          </>
        )}
      </div>
    </div>
  );
}

function MeetupCard({ meetup, mine, me, t, when, onAnswer }: { meetup: Meetup; mine: boolean; me: string; t: T; when: string; onAnswer: (a: 'accept' | 'decline' | 'cancel') => void }) {
  const pending = meetup.status === 'proposed';
  const cls = meetup.status === 'accepted' ? 'paid' : meetup.status === 'proposed' ? 'pending' : 'refunded';
  return (
    <div className={`mcard`} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', borderColor: meetup.status === 'accepted' ? 'var(--p)' : undefined }} data-testid="meetup-card">
      <span className="muted" style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}><Ico name="cal" size={14} />{t('meetupCardTitle')}</span>
      <b>{meetup.place_text}</b><span>{when}</span>
      <span className={`stt ${cls}`} style={{ justifySelf: 'start' }}>{t(`meetupStatus.${meetup.status}`)}</span>
      {pending && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {meetup.proposed_by !== me ? <><button className="btn sm" onClick={() => onAnswer('accept')}>{t('accept')}</button><button className="btn ghost sm" onClick={() => onAnswer('decline')}>{t('decline')}</button></>
            : <button className="btn ghost sm" onClick={() => onAnswer('cancel')}>{t('cancelMeetup')}</button>}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- sheets */
function AmountSheet({ open, counter, listing, base, t, tb, price, onClose, onSubmit }: {
  open: boolean; counter: boolean; listing: Listing; base: number; t: T; tb: TB; price: (c: number) => string; onClose: () => void; onSubmit: (centavos: number, note: string) => Promise<void>;
}) {
  const listingPrice = listing.price_centavos;
  const [v, setV] = useState(''); const [note, setNote] = useState(''); const [e, setE] = useState(''); const [busy, setBusy] = useState(false);
  const suggest = counter && base ? Math.round((base + listingPrice) / 2 / 1000) * 10 : Math.round((listingPrice * 0.9) / 1000) * 10;
  // pre-fill the suggestion each time the sheet opens
  useEffect(() => { if (open) { setV(String(suggest)); setE(''); } }, [open, suggest]);
  const parsed = parsePesos(v, listingPrice);
  const pct = parsed.ok ? discountPercent(parsed.centavos, listingPrice) : 0;
  const submit = async () => {
    const r = parsePesos(v, listingPrice);
    if (!r.ok) return setE(r.reason === 'empty' ? t('errEmpty') : r.reason === 'invalid' ? t('errInvalid') : t('errHigh', { price: price(listingPrice) }));
    setE(''); setBusy(true); await onSubmit(r.centavos, note.trim()); setBusy(false); setNote('');
  };
  return (
    <Sheet open={open} onClose={onClose} title={counter ? t('counterTitle') : t('offerTitle')}>
      <div style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span style={{ width: 52, height: 52, borderRadius: 12, overflow: 'hidden', flexShrink: 0, background: '#DCE6E3' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {listing.photo && <img src={listing.photo} alt="" width={44} height={44} decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
          </span>
          <span style={{ flex: 1, minWidth: 0 }}><b className="ell" style={{ fontSize: 14, display: 'block' }}>{listing.title}</b><span className="muted" style={{ fontSize: 13 }}>{tb('priceLabel')} <b style={{ color: 'var(--t)' }}>{price(listingPrice)}</b></span></span>
        </div>
        {counter && base > 0 && <p className="muted" style={{ margin: 0, fontSize: 13 }}>{tb('buyerOffer')} <b style={{ color: 'var(--t)' }}>{price(base)}</b></p>}
        <div className="field"><label htmlFor="amt">{counter ? t('counterTitle') : tb('yourOffer')}</label>
          <div style={{ position: 'relative' }}><span style={{ position: 'absolute', left: 14, top: 13, font: "900 22px var(--font-jakarta),sans-serif" }}>₱</span>
            <input id="amt" inputMode="decimal" autoComplete="off" value={v} onChange={(x) => setV(x.target.value)} style={{ paddingLeft: 36, fontWeight: 900, fontSize: 24, height: 56 }} /></div>
        </div>
        {!counter && parsed.ok && <div style={{ fontSize: 13 }}><b>{price(parsed.centavos)}</b> · {t('below', { n: pct })}{pct > 40 ? <span style={{ color: '#8A5A00' }}> · {tb('tooLow')}</span> : null}</div>}
        {!counter && (
          <div style={{ display: 'flex', gap: 8 }}>
            {[5, 10, 15, 20].map((p) => <button key={p} type="button" className="chip" style={{ height: 36, fontSize: 13 }} onClick={() => setV(String(Math.round((listingPrice * (1 - p / 100)) / 1000) * 10))}>−{p}%</button>)}
          </div>
        )}
        {!counter && <div className="field"><label htmlFor="note">{t('offerNote')}</label><textarea id="note" maxLength={200} placeholder={tb('notePh')} value={note} onChange={(x) => setNote(x.target.value)} style={{ minHeight: 70 }} /></div>}
        {e && <p className="error" role="alert">{e}</p>}
        <button className="btn" onClick={submit} disabled={busy}><Ico name="send" size={20} />{counter ? t('counterSend') : t('offerSend')}</button>
        {!counter && <p className="muted" style={{ fontSize: 11, margin: 0, textAlign: 'center' }}>{tb('offerFine')}</p>}
      </div>
    </Sheet>
  );
}

function MeetupSheet({ open, t, onClose, onSubmit }: { open: boolean; t: T; onClose: () => void; onSubmit: (place: string, whenIso: string) => Promise<void> }) {
  const [place, setPlace] = useState(''); const [when, setWhen] = useState(''); const [e, setE] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (place.trim().length < 2) return setE(t('errPlace'));
    const d = new Date(when);
    if (!when || Number.isNaN(d.getTime()) || d.getTime() <= Date.now()) return setE(t('errWhen'));
    setE(''); setBusy(true); await onSubmit(place.trim(), d.toISOString()); setBusy(false); setPlace(''); setWhen('');
  };
  return (
    <Sheet open={open} onClose={onClose} title={t('meetupTitle')}>
      <div style={{ display: 'grid', gap: 14 }}>
        <div className="field"><label htmlFor="pl">{t('place')}</label><input id="pl"  maxLength={120} placeholder={t('placePh')} value={place} onChange={(x) => setPlace(x.target.value)} /><p className="muted" style={{ fontSize: 13 }}>{t('placeHint')}</p></div>
        <div className="field"><label htmlFor="wh">{t('when')}</label><input id="wh"  type="datetime-local" value={when} onChange={(x) => setWhen(x.target.value)} /></div>
        {e && <p className="error" role="alert">{e}</p>}
        <button className="btn" onClick={submit} disabled={busy}>{t('propose')}</button>
      </div>
    </Sheet>
  );
}

function RateSheet({ open, name, t, onClose, onSubmit }: { open: boolean; name: string; t: T; onClose: () => void; onSubmit: (stars: number, body: string) => Promise<void> }) {
  const [stars, setStars] = useState(0); const [body, setBody] = useState(''); const [busy, setBusy] = useState(false);
  return (
    <Sheet open={open} onClose={onClose} title={t('rateTitle')}>
      <div style={{ display: 'grid', gap: 14 }}>
        <p style={{ textAlign: 'center' }}>{t('rateText', { name })}</p>
        <div className="stars" role="radiogroup" aria-label={t('rateTitle')}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={t('stars', { n })} className={n <= stars ? 'on' : ''} onClick={() => setStars(n)}><Icon name="star" size={36} /></button>
          ))}
        </div>
        <div className="field"><label htmlFor="rv">{t('rateComment')}</label><textarea id="rv"  rows={3} maxLength={500} placeholder={t('ratePh')} value={body} onChange={(x) => setBody(x.target.value)} /></div>
        <button className="btn" disabled={!stars || busy} onClick={async () => { setBusy(true); await onSubmit(stars, body.trim()); setBusy(false); }}>{t('rateSend')}</button>
        <button className="btn ghost" onClick={onClose}>{t('rateLater')}</button>
      </div>
    </Sheet>
  );
}

/** Chat photos live in a private bucket: fetch a short-lived signed link, only the two people in the chat can get one. */
function ChatImage({ path, alt }: { path: string; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [big, setBig] = useState(false);
  useEffect(() => {
    let off = false;
    createClient().storage.from('chat-photos').createSignedUrl(path, 3600).then(({ data }) => { if (!off && data) setUrl(data.signedUrl); });
    return () => { off = true; };
  }, [path]);
  if (!url) return <span style={{ display: 'block', width: 200, height: 150, borderRadius: 10, background: 'rgba(0,0,0,.08)' }} />;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={alt} loading="lazy" decoding="async" onClick={() => setBig(true)} style={{ display: 'block', maxWidth: 220, maxHeight: 280, borderRadius: 10, cursor: 'zoom-in' }} />
      {big && (
        <div onClick={() => setBig(false)} role="dialog" aria-label={alt} style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,.85)', display: 'grid', placeItems: 'center', cursor: 'zoom-out' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={alt} style={{ maxWidth: '96vw', maxHeight: '92vh' }} />
        </div>
      )}
    </>
  );
}
