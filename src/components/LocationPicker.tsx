'use client';
import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { TOWNS, nearestTown, searchPlaces } from '@/lib/geo';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

export type PickedPlace = { town: string | null; barangay: string | null; freeText: string | null };

/**
 * Searchable PSGC picker + GPS + free text. Privacy: GPS is converted to the nearest TOWN on the device;
 * coordinates are never stored or sent anywhere. The "mark on map" action is enabled when a map provider is configured.
 */
export function LocationPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (p: PickedPlace) => void }) {
  const t = useTranslations('location');
  const [q, setQ] = useState('');
  const [note, setNote] = useState('');
  const [free, setFree] = useState('');
  const [gps, setGps] = useState(false);
  const results = useMemo(() => searchPlaces(q), [q]);

  const pick = (p: PickedPlace) => { onPick(p); onClose(); setQ(''); setNote(''); };

  const useGps = () => {
    if (!('geolocation' in navigator)) return setNote(t('gpsDenied'));
    setGps(true); setNote(t('gpsWorking'));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps(false);
        const { town } = nearestTown({ lat: pos.coords.latitude, lng: pos.coords.longitude }, TOWNS);
        setNote(t('nearest', { town: town.name }));
        pick({ town: town.name, barangay: null, freeText: null });
      },
      () => { setGps(false); setNote(t('gpsDenied')); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('title')}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input className="input" type="search" placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('search')} />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="chip" onClick={useGps} disabled={gps}><Icon name="target" size={18} />{t('useGps')}</button>
          <button type="button" className="chip" disabled title={t('mapSoon')}><Icon name="map" size={18} />{t('markMap')}</button>
        </div>
        {note && <p className="help" role="status">{note}</p>}
        <div role="listbox" aria-label={t('title')}>
          {results.length === 0 && <p className="help">{t('none')}</p>}
          {results.map((r) => (
            <button key={`${r.town}-${r.barangay ?? ''}`} type="button" role="option" aria-selected={false} className="list-row"
              onClick={() => pick({ town: r.town, barangay: r.barangay ?? null, freeText: null })}>
              <Icon name="pin" size={18} />
              <span style={{ flex: 1 }}>{r.barangay ? `${r.barangay}, ${r.town}` : r.town}</span>
            </button>
          ))}
        </div>
        <div className="field">
          <label htmlFor="free-place">{t('notListed')}</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input id="free-place" className="input" maxLength={80} value={free} onChange={(e) => setFree(e.target.value)} placeholder={t('freeText')} />
            <button type="button" className="btn small" disabled={free.trim().length < 2} onClick={() => pick({ town: null, barangay: null, freeText: free.trim() })}>{t('useThis')}</button>
          </div>
        </div>
        <p className="help">{t('privacy')}</p>
      </div>
    </Sheet>
  );
}
