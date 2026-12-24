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
const TILES = process.env.NEXT_PUBLIC_MAP_TILES || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

/** Map of El Nido and Port Barton for the app: pins per town with their item count, and the items of the town in view below. */
export function AppMap({ items, error }: { items: Row[]; error: boolean }) {
  const t = useTranslations('map');
  const f = useFormatter();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const counts = useMemo(() => { const m: Record<string, number> = {}; for (const i of items) if (i.town) m[i.town] = (m[i.town] ?? 0) + 1; return m; }, [items]);

  useEffect(() => {
    let dead = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (dead || !box.current) return;
      const m = L.map(box.current, { zoomControl: false, attributionControl: true, minZoom: 6, maxZoom: 18 });
      map.current = m;
      L.tileLayer(TILES, { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(m);
      m.fitBounds(HOME_BOUNDS);
      for (const tw of TOWNS) {
        const n = counts[tw.db] ?? 0;
        const icon = L.divIcon({ className: 'mapx-pin', html: `<span class="mp-dot${n > 0 ? ' has' : ''}">${n > 0 ? n : ''}</span><span class="mp-name">${tw.name}</span>`, iconSize: [0, 0], iconAnchor: [0, 0] });
        const mk = L.marker([tw.la, tw.lo], { icon, keyboard: true, title: `${tw.name}: ${t('products', { n })}` }).addTo(m);
        mk.getElement()?.setAttribute('aria-label', `${tw.name}: ${t('products', { n })}`);
        mk.on('click', () => { m.flyTo([tw.la, tw.lo], 13, { duration: 0.6 }); setSel(tw.db); });
      }
    })();
    return () => { dead = true; map.current?.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const list = items.filter((i) => i.town && (!sel || i.town === sel));
  const price = (n: number) => f.number(n / 100, { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });
  const pick = (tw: (typeof TOWNS)[number] | null) => { setSel(tw?.db ?? null); if (tw) map.current?.flyTo([tw.la, tw.lo], 13, { duration: 0.6 }); else map.current?.fitBounds(HOME_BOUNDS); };

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div ref={box} role="region" aria-label={t('mapLabel')} style={{ flex: '0 0 42%', background: '#CFE8E3' }} />
      <div className="row" style={{ paddingTop: 10, paddingBottom: 4 }}>
        <button type="button" className={`chip${!sel ? ' on' : ''}`} onClick={() => pick(null)}>{t('all')}</button>
        {TOWNS.map((tw) => <button key={tw.db} type="button" className={`chip${sel === tw.db ? ' on' : ''}`} onClick={() => pick(tw)}>{tw.name} · {counts[tw.db] ?? 0}</button>)}
      </div>
      <p className="muted" aria-live="polite" style={{ margin: '4px 16px 6px', fontSize: 13 }}>{error ? t('loadError') : t('inArea', { n: list.length })}</p>
      <div className="scroll" style={{ flex: 1, minHeight: 0 }}>
        {list.map((i) => (
          <Link key={i.id} href={`/app/listing/${i.id}`} className="list-item">
            <span style={{ width: 56, height: 56, borderRadius: 14, overflow: 'hidden', background: '#DCE6E3', flex: 'none', display: 'grid', placeItems: 'center' }}>
              {i.photo
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={i.photo} alt="" width={56} height={56} loading="lazy" style={{ width: 56, height: 56, objectFit: 'cover' }} />
                : <Icon name="tag" size={22} />}
            </span>
            <span style={{ display: 'grid', gap: 2 }}><b>{price(i.price)}</b><span style={{ fontSize: 14 }}>{i.title}</span><em className="muted" style={{ fontSize: 12, fontStyle: 'normal' }}>{i.town === 'San Vicente' ? 'Port Barton' : i.town}</em></span>
          </Link>))}
        {!error && list.length === 0 && <div className="empty">{t('empty')}</div>}
      </div>
    </div>
  );
}
