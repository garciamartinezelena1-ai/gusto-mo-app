'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { Map as LMap, LayerGroup, Marker } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import cats from '@/data/categories.json';
import { Icon, type IconName } from '@/components/Icon';
import { AppSheet } from '../AppSheet';
import { XIcon } from '../_a/icons';

import { PageTitle } from '../_a/PageTitle';
type Row = { id: string; title: string; price: number; was: number | null; photo: string | null; town: string | null; place: string | null; cat: string };
// Only the TOWN of a listing is ever stored (privacy), so products are grouped on their town's centre.
const TOWNS = [
  { db: 'El Nido', name: 'El Nido', lo: 119.39, la: 11.18 },
  { db: 'San Vicente', name: 'Port Barton', lo: 119.25, la: 10.53 },
];
const HOME_BOUNDS: [[number, number], [number, number]] = [[10.3, 119.0], [11.4, 119.6]];
const TILES = process.env.NEXT_PUBLIC_MAP_TILES || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const RADII = [null, 10, 50, 150] as const;
const km = (a: { la: number; lo: number }, b: { la: number; lo: number }) => {
  const r = (d: number) => (d * Math.PI) / 180; const R = 6371;
  const x = Math.sin(r(b.la - a.la) / 2) ** 2 + Math.cos(r(a.la)) * Math.cos(r(b.la)) * Math.sin(r(b.lo - a.lo) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};
const peso = (n: number) => `₱${Math.round(n / 100).toLocaleString('en-US')}`;

/** Palawan map of the app: header, category chips, the real (Leaflet) map with a pin per town, and "near you" cards. */
export function AppMap({ items, error, initialCat, initialTown }: { items: Row[]; error: boolean; initialCat: string | null; initialTown: string | null }) {
  const t = useTranslations('map');
  const tx = useTranslations('appSearch');
  const tc = useTranslations('categories');
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const lib = useRef<typeof import('leaflet') | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const meMarker = useRef<Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [cat, setCat] = useState<string | null>(cats.some((c) => c.id === initialCat) ? initialCat : null);
  const [home, setHome] = useState(TOWNS.find((x) => x.db === initialTown) ?? TOWNS[0]);
  const [radius, setRadius] = useState<number | null>(null);
  const [sheet, setSheet] = useState(false);
  const [geoErr, setGeoErr] = useState(false);

  const near = useMemo(() => items.filter((i) => {
    if (cat && i.cat !== cat) return false;
    const tw = TOWNS.find((x) => x.db === i.town);
    if (!tw) return false;
    return radius === null || km(home, tw) <= radius;
  }), [items, cat, radius, home]);
  const counts = useMemo(() => { const m: Record<string, number> = {}; for (const i of near) if (i.town) m[i.town] = (m[i.town] ?? 0) + 1; return m; }, [near]);

  useEffect(() => {
    let dead = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (dead || !box.current) return;
      lib.current = L;
      const m = L.map(box.current, { zoomControl: false, attributionControl: true, minZoom: 6, maxZoom: 18 });
      map.current = m;
      L.tileLayer(TILES, { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(m);
      m.fitBounds(HOME_BOUNDS);
      layer.current = L.layerGroup().addTo(m);
      setReady(true);
    })();
    return () => { dead = true; map.current?.remove(); map.current = null; layer.current = null; };
  }, []);

  useEffect(() => {
    const L = lib.current; const m = map.current; const g = layer.current;
    if (!ready || !L || !m || !g) return;
    g.clearLayers();
    for (const tw of TOWNS) {
      const n = counts[tw.db] ?? 0;
      const icon = L.divIcon({ className: 'mapx-pin', html: `<span class="mp-dot${n > 0 ? ' has' : ''}">${n > 0 ? n : ''}</span><span class="mp-name">${tw.name}</span>`, iconSize: [0, 0], iconAnchor: [0, 0] });
      const mk = L.marker([tw.la, tw.lo], { icon, keyboard: true, title: `${tw.name}: ${t('products', { n })}` }).addTo(g);
      mk.getElement()?.setAttribute('aria-label', `${tw.name}: ${t('products', { n })}`);
      mk.on('click', () => m.flyTo([tw.la, tw.lo], 13, { duration: 0.6 }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, counts]);

  const locate = () => {
    setGeoErr(false);
    if (!navigator.geolocation) return setGeoErr(true);
    navigator.geolocation.getCurrentPosition((p) => {
      const L = lib.current; const m = map.current; if (!L || !m) return;
      meMarker.current?.remove();
      meMarker.current = L.marker([p.coords.latitude, p.coords.longitude], { icon: L.divIcon({ className: '', html: '<span style="display:block;width:16px;height:16px;border-radius:50%;border:3px solid #2F4DB8;background:#fff;box-shadow:0 0 0 4px rgba(47,77,184,.2)"></span>', iconSize: [16, 16], iconAnchor: [8, 8] }) }).addTo(m);
      m.flyTo([p.coords.latitude, p.coords.longitude], 12, { duration: 0.6 });
    }, () => setGeoErr(true), { timeout: 8000 });
  };

  return (
    <div className="view" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <PageTitle title={tx('mapTitle')} />
      <header className="top">
        <button type="button" className="ib" aria-label={tx('back')} onClick={() => (window.history.length > 1 ? router.back() : router.push('/app'))}><Icon name="back" size={22} /></button>
        <h2 className="disp">{tx('mapTitle')}</h2>
        <button type="button" className="chip" style={{ height: 36, fontSize: 12 }} onClick={() => setSheet(true)}><Icon name="pin" size={14} />{home.name}</button>
      </header>
      <div className="a-band" style={{ padding: '10px 0' }}>
        <div className="row">
          <button type="button" className={`chip${!cat ? ' on' : ''}`} onClick={() => setCat(null)}>{tx('all')}</button>
          {cats.map((c) => <button key={c.id} type="button" className={`chip${cat === c.id ? ' on' : ''}`} onClick={() => setCat(c.id)}><Icon name={c.icon as IconName} size={16} />{tc(c.id)}</button>)}
        </div>
      </div>
      <div className="a-mapwrap">
        <div ref={box} role="region" aria-label={t('mapLabel')} style={{ background: '#CFE8E3' }} />
        <div className="a-maptools">
          <button type="button" className="ib solid" aria-label={t('zoomIn')} onClick={() => map.current?.zoomIn()}><Icon name="plus" size={22} /></button>
          <button type="button" className="ib solid" aria-label={t('zoomOut')} onClick={() => map.current?.zoomOut()}><XIcon name="minus" size={22} /></button>
          <button type="button" className="ib solid" aria-label={tx('myLocation')} style={{ color: '#2F4DB8' }} onClick={locate}><Icon name="target" size={22} /></button>
          <button type="button" className="ib solid" aria-label={t('reset')} onClick={() => map.current?.fitBounds(HOME_BOUNDS)}><Icon name="map" size={22} /></button>
        </div>
        <div className="a-maplegend">
          <span style={{ display: 'flex', gap: 5, alignItems: 'center' }}><i style={{ width: 10, height: 10, borderRadius: '50%', background: '#FFD166', display: 'inline-block' }} />{tx('legendListings')}</span>
          <span style={{ display: 'flex', gap: 5, alignItems: 'center' }}><i style={{ width: 10, height: 10, borderRadius: '50%', border: '2px solid #2F4DB8', display: 'inline-block' }} />{tx('legendMe')}</span>
        </div>
        <div className="a-mapinfo"><b>{tx('mapOpen')}</b><br /><span className="muted">{tx('mapOpenSub')}</span></div>
        <span className="a-mapnote">{tx('mapNote')}</span>
      </div>
      <div className="a-mapsheet">
        <div className="grab" style={{ marginBottom: 8 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 16px 10px', flexWrap: 'wrap' }}>
          <b className="disp" style={{ fontSize: 18, flex: 1 }}>{tx('nearYou')}</b>
          {RADII.map((r) => <button key={String(r)} type="button" className={`chip${radius === r ? ' sel' : ''}`} style={{ height: 32, fontSize: 12, padding: '0 10px' }} onClick={() => setRadius(r)}>{r === null ? tx('all') : `${r} km`}</button>)}
        </div>
        {geoErr && <p className="muted" role="status" style={{ margin: '0 16px 6px', fontSize: 12 }}>{tx('geoErr')}</p>}
        <p className="muted" aria-live="polite" style={{ margin: '0 16px 8px', fontSize: 12 }}>{error ? t('loadError') : t('inArea', { n: near.length })}</p>
        <div className="row" style={{ paddingBottom: 4 }}>
          {near.slice(0, 40).map((i) => {
            const c = cats.find((x) => x.id === i.cat);
            return (
              <Link key={i.id} href={`/app/listing/${i.id}`} className="mini">
                <div className="art" style={{ height: 86, borderRadius: 0, background: i.photo ? `#DCE6E3 url(${i.photo}) center/cover` : c ? `linear-gradient(140deg,${c.color},${c.color2})` : '#DCE6E3', color: '#fff' }}>
                  {!i.photo && c && <Icon name={c.icon as IconName} size={36} stroke={1.7} />}
                </div>
                <div style={{ padding: '7px 9px' }}>
                  <div className="disp">{peso(i.price)}</div>
                  <div style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{i.title}</div>
                  <div style={{ fontSize: 11 }} className="muted">{i.place ?? i.town}</div>
                </div>
              </Link>);
          })}
        </div>
        {!error && near.length === 0 && <div className="empty" style={{ padding: '14px 24px' }}>{t('empty')}</div>}
      </div>
      <AppSheet open={sheet} onClose={() => setSheet(false)} title={tx('myArea')}>
        <p className="muted" style={{ margin: '0 0 12px', fontSize: 13 }}>{tx('myAreaHelp')}</p>
        <div className="a-fopts">
          {TOWNS.map((tw) => <button key={tw.db} type="button" className={`chip${home.db === tw.db ? ' sel' : ''}`} onClick={() => { setHome(tw); setSheet(false); map.current?.flyTo([tw.la, tw.lo], 12, { duration: 0.6 }); }}>{tw.name}</button>)}
        </div>
      </AppSheet>
    </div>
  );
}
