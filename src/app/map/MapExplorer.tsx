'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import LAND, { PALAWAN } from '@/data/ph-islands';
import { Icon } from '@/components/Icon';

type Row = { id: string; title: string; price: number; photo: string | null; town: string | null };
// Only the TOWN of a listing is ever stored (privacy), so products are grouped on their town's centre.
const TOWNS = [
  { db: 'El Nido', name: 'El Nido', lo: 119.39, la: 11.18 },
  { db: 'San Vicente', name: 'Port Barton', lo: 119.25, la: 10.53 },
].map((t) => ({ ...t, x: (t.lo - 116.8) * 100, y: (19.2 - t.la) * 100 }));
const HOME = { cx: 255, cy: 880, w: 330 };
const MIN_W = 40, MAX_W = 900;
const ASPECT_FALLBACK = 1;

export function MapExplorer({ items, error }: { items: Row[]; error: boolean }) {
  const t = useTranslations('map');
  const f = useFormatter();
  const [view, setView] = useState(HOME);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; w: number } | null>(null);

  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth || 800, h: el.clientHeight || 600 }));
    ro.observe(el); setSize({ w: el.clientWidth || 800, h: el.clientHeight || 600 });
    return () => ro.disconnect();
  }, []);

  const aspect = size.h / Math.max(size.w, 1) || ASPECT_FALLBACK;
  const vh = view.w * aspect;
  const vb = { x: view.cx - view.w / 2, y: view.cy - vh / 2, w: view.w, h: vh };

  const zoomAt = useCallback((factor: number, fx = 0.5, fy = 0.5) => {
    setView((v) => {
      const nw = Math.min(MAX_W, Math.max(MIN_W, v.w * factor));
      const h = v.w * aspect;
      // keep the point under (fx, fy) fixed while zooming
      const px = v.cx - v.w / 2 + fx * v.w, py = v.cy - h / 2 + fy * h;
      return { w: nw, cx: px - (fx - 0.5) * nw, cy: py - (fy - 0.5) * nw * aspect };
    });
  }, [aspect]);

  useEffect(() => {
    const el = box.current; if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(e.deltaY * 0.0015), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const onDown = (e: React.PointerEvent) => {
    if ((e.target as Element).closest('.mapx-pin, .mapx-ctl')) return; // let a tap on a pin act as a click
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 1) drag.current = { x: e.clientX, y: e.clientY, cx: view.cx, cy: view.cy };
    if (pts.current.size === 2) { const [a, b] = [...pts.current.values()]; pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), w: view.w }; drag.current = null; }
  };
  const onMove = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const el = box.current; if (!el) return;
    if (pts.current.size === 2 && pinch.current) {
      const [a, b] = [...pts.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const nw = Math.min(MAX_W, Math.max(MIN_W, pinch.current.w * (pinch.current.d / Math.max(d, 1))));
      setView((v) => ({ ...v, w: nw }));
    } else if (drag.current) {
      const scale = view.w / el.clientWidth;
      setView((v) => ({ ...v, cx: drag.current!.cx - (e.clientX - drag.current!.x) * scale, cy: drag.current!.cy - (e.clientY - drag.current!.y) * scale }));
    }
  };
  const onUp = (e: React.PointerEvent) => { pts.current.delete(e.pointerId); if (pts.current.size < 2) pinch.current = null; if (pts.current.size === 0) drag.current = null; };

  const counts = useMemo(() => { const m: Record<string, number> = {}; for (const i of items) if (i.town) m[i.town] = (m[i.town] ?? 0) + 1; return m; }, [items]);
  const inView = TOWNS.filter((tw) => tw.x >= vb.x && tw.x <= vb.x + vb.w && tw.y >= vb.y && tw.y <= vb.y + vb.h);
  const visibleDb = new Set(inView.map((tw) => tw.db));
  const list = items.filter((i) => i.town && visibleDb.has(i.town));
  const price = (n: number) => f.number(n / 100, { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });
  const focus = (tw: (typeof TOWNS)[number]) => setView({ cx: tw.x, cy: tw.y, w: 90 });

  return (
    <div className="mapx">
      <aside className="mapx-list" aria-label={t('listLabel')}>
        <div className="mapx-head">
          <h1>{t('title')}</h1>
          <p aria-live="polite">{error ? t('loadError') : t('inArea', { n: list.length })}</p>
          <div className="mapx-towns">
            {TOWNS.map((tw) => <button key={tw.db} type="button" onClick={() => focus(tw)} className={visibleDb.has(tw.db) && inView.length === 1 ? 'on' : ''}>{tw.name} <b>{counts[tw.db] ?? 0}</b></button>)}
            <button type="button" onClick={() => setView(HOME)}>{t('all')}</button>
          </div>
        </div>
        <ul>
          {list.map((i) => (
            <li key={i.id}>
              <Link href={`/listing/${i.id}`} className="mapx-item">
                <span className="th">{i.photo
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={i.photo} alt="" width={64} height={64} loading="lazy" />
                  : <Icon name="tag" size={22} />}</span>
                <span><b>{price(i.price)}</b><span>{i.title}</span><em>{i.town === 'San Vicente' ? 'Port Barton' : i.town}</em></span>
              </Link>
            </li>))}
          {!error && list.length === 0 && <li className="mapx-empty">{t('empty')}</li>}
        </ul>
      </aside>
      <div className="mapx-map" ref={box} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={t('mapLabel')}>
          <defs>
            <linearGradient id="mlandg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5FE3C8" /><stop offset="1" stopColor="#13A58C" /></linearGradient>
            <linearGradient id="mpalg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFE9A8" /><stop offset=".5" stopColor="#7DF0D3" /><stop offset="1" stopColor="#1CC5A6" /></linearGradient>
            <filter id="mglow" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5" /></filter>
          </defs>
          <path className="m-glow" d={LAND} filter="url(#mglow)" />
          <path className="m-land" d={LAND} fill="url(#mlandg)" />
          <path className="m-pal" d={PALAWAN} fill="url(#mpalg)" />
          <path className="m-coast" d={LAND} vectorEffect="non-scaling-stroke" />
          {TOWNS.map((tw) => {
            const n = counts[tw.db] ?? 0;
            const s = vb.w / Math.max(size.w, 1); // map units per screen pixel: pins and labels keep a constant, modest on-screen size
            return (
              <g key={tw.db} className="mapx-pin" tabIndex={0} role="button" aria-label={`${tw.name}: ${t('products', { n })}`}
                onClick={() => focus(tw)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); focus(tw); } }}>
                {n > 0 && <circle className="pulse" cx={tw.x} cy={tw.y} r={11 * s} fill="none" stroke="#FFD166" strokeWidth={2 * s} />}
                {n > 0
                  ? <circle cx={tw.x} cy={tw.y} r={12 * s} fill="#FFD166" stroke="#fff" strokeWidth={2 * s} />
                  : <circle cx={tw.x} cy={tw.y} r={6 * s} fill="#fff" opacity={0.85} />}
                {n > 0 && <text x={tw.x} y={tw.y + 4.5 * s} textAnchor="middle" fontFamily="Nunito" fontWeight="900" fontSize={13 * s} fill="#0F2830">{n}</text>}
                <text className="m-name" x={tw.x + 18 * s} y={tw.y + 5 * s} style={{ fontSize: 14 * s, strokeWidth: 3 * s }}>{tw.name}</text>
              </g>);
          })}
        </svg>
        <div className="mapx-ctl">
          <button type="button" onClick={() => zoomAt(0.6)} aria-label={t('zoomIn')}><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></button>
          <button type="button" onClick={() => zoomAt(1 / 0.6)} aria-label={t('zoomOut')}><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></button>
          <button type="button" onClick={() => setView(HOME)} aria-label={t('reset')}><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
        </div>
        <p className="mapx-hint">{t('hint')}</p>
      </div>
    </div>
  );
}
