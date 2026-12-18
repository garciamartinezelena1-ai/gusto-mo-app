'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import type { Map as LMap } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Icon } from '@/components/Icon';

type Row = { id: string; title: string; price: number; photo: string | null; town: string | null };
// Only the TOWN of a listing is ever stored (privacy), so products are grouped on their town's centre.
const TOWNS = [
  { db: 'El Nido', name: 'El Nido', lo: 119.39, la: 11.18 },
  { db: 'San Vicente', name: 'Port Barton', lo: 119.25, la: 10.53 },
];
const HOME_BOUNDS: [[number, number], [number, number]] = [[10.3, 119.0], [11.4, 119.6]];
// Real street map. Override with NEXT_PUBLIC_MAP_TILES (e.g. a MapTiler/Stadia raster URL) when traffic grows.
const TILES = process.env.NEXT_PUBLIC_MAP_TILES || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

type Bounds = { w: number; s: number; e: number; n: number };

export function MapExplorer({ items, error }: { items: Row[]; error: boolean }) {
  const t = useTranslations('map');
  const f = useFormatter();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const [bounds, setBounds] = useState<Bounds | null>(null);

  const counts = useMemo(() => { const m: Record<string, number> = {}; for (const i of items) if (i.town) m[i.town] = (m[i.town] ?? 0) + 1; return m; }, [items]);

  useEffect(() => {
    const el = box.current; if (!el) return;
    let dead = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (dead || !box.current) return;
      const m = L.map(box.current, { zoomControl: false, attributionControl: true, minZoom: 6, maxZoom: 18, worldCopyJump: false });
      map.current = m;
      L.tileLayer(TILES, { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(m);
      m.fitBounds(HOME_BOUNDS);
      for (const tw of TOWNS) {
        const n = counts[tw.db] ?? 0;
        const icon = L.divIcon({
          className: 'mapx-pin',
          html: `<span class="mp-dot${n > 0 ? ' has' : ''}">${n > 0 ? n : ''}</span><span class="mp-name">${tw.name}</span>`,
          iconSize: [0, 0], iconAnchor: [0, 0],
        });
        const mk = L.marker([tw.la, tw.lo], { icon, keyboard: true, title: `${tw.name}: ${t('products', { n })}` }).addTo(m);
        mk.getElement()?.setAttribute('aria-label', `${tw.name}: ${t('products', { n })}`);
        mk.on('click', () => m.flyTo([tw.la, tw.lo], 13, { duration: 0.6 }));
      }
      const sync = () => { const b = m.getBounds(); setBounds({ w: b.getWest(), s: b.getSouth(), e: b.getEast(), n: b.getNorth() }); };
      m.on('moveend', sync); sync();
    })();
    return () => { dead = true; map.current?.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const inView = bounds ? TOWNS.filter((tw) => tw.lo >= bounds.w && tw.lo <= bounds.e && tw.la >= bounds.s && tw.la <= bounds.n) : TOWNS;
  const visibleDb = new Set(inView.map((tw) => tw.db));
  const list = items.filter((i) => i.town && visibleDb.has(i.town));
  const price = (n: number) => f.number(n / 100, { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });
  const focus = (tw: (typeof TOWNS)[number]) => map.current?.flyTo([tw.la, tw.lo], 13, { duration: 0.6 });
  const reset = () => map.current?.fitBounds(HOME_BOUNDS);

  return (
    <div className="mapx">
      <aside className="mapx-list" aria-label={t('listLabel')}>
        <div className="mapx-head">
          <h1>{t('title')}</h1>
          <p aria-live="polite">{error ? t('loadError') : t('inArea', { n: list.length })}</p>
          <div className="mapx-towns">
            {TOWNS.map((tw) => <button key={tw.db} type="button" onClick={() => focus(tw)} className={visibleDb.has(tw.db) && inView.length === 1 ? 'on' : ''}>{tw.name} <b>{counts[tw.db] ?? 0}</b></button>)}
            <button type="button" onClick={reset}>{t('all')}</button>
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
      <div className="mapx-map">
        <div ref={box} className="mapx-leaf" role="region" aria-label={t('mapLabel')} />
        <div className="mapx-ctl">
          <button type="button" onClick={() => map.current?.zoomIn()} aria-label={t('zoomIn')}><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></button>
          <button type="button" onClick={() => map.current?.zoomOut()} aria-label={t('zoomOut')}><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></button>
          <button type="button" onClick={reset} aria-label={t('reset')}><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
        </div>
        
      </div>
    </div>
  );
}
