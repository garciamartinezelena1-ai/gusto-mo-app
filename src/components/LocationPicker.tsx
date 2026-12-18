'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { TOWNS } from '@/lib/geo';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

export type PickedPlace = { town: string | null; barangay: string | null; freeText: string | null };

/** Launch places. Port Barton is a barangay of San Vicente, so it is filed under San Vicente. */
const LAUNCH = [
  { key: 'El Nido', db: 'El Nido', label: 'El Nido', first: null as string | null },
  { key: 'Port Barton', db: 'San Vicente', label: 'Port Barton', first: 'Port Barton' as string | null },
];
const SOON = TOWNS.map((t) => t.name).filter((n) => n !== 'El Nido' && n !== 'San Vicente').sort((a, b) => a.localeCompare(b));

/** Human label for a picked place ("San Vicente" is shown as Port Barton). */
export const placeText = (p: PickedPlace | null) => {
  if (!p) return '';
  if (p.freeText) return p.freeText;
  const town = p.town === 'San Vicente' ? 'Port Barton' : p.town;
  const zone = p.barangay && p.barangay !== 'Port Barton' ? p.barangay.replace(/ \(Barangay \d\)| Pob\./g, '').trim() : '';
  return [zone, town].filter(Boolean).join(', ');
};

/**
 * Two steps: 1) town (only El Nido and Port Barton are selectable, the rest are "coming soon"), 2) zone (barangay).
 * Privacy: only the town and zone NAMES are stored, never coordinates.
 */
export function LocationPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (p: PickedPlace) => void }) {
  const t = useTranslations('location');
  const [town, setTown] = useState<(typeof LAUNCH)[number] | null>(null);
  const close = () => { onClose(); setTown(null); };
  const pick = (barangay: string | null) => { if (!town) return; onPick({ town: town.db, barangay, freeText: null }); close(); };
  const zones = town ? (TOWNS.find((x) => x.name === town.db)?.barangays ?? []) : [];
  const ordered = town?.first ? [town.first, ...zones.filter((z) => z !== town.first)] : zones;

  return (
    <Sheet open={open} onClose={close} title={town ? `${t('zoneTitle')} · ${town.label}` : t('townTitle')}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {!town ? (
          <>
            {LAUNCH.map((l) => (
              <button key={l.key} type="button" className="list-row" onClick={() => setTown(l)}>
                <Icon name="pin" size={18} /><span style={{ flex: 1, fontWeight: 700 }}>{l.label}</span><Icon name="chevron" size={18} />
              </button>
            ))}
            <p className="help" style={{ margin: '10px 0 0', fontWeight: 700 }}>{t('soon')}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} aria-label={t('soon')}>
              {SOON.map((n) => (
                <span key={n} aria-disabled="true" style={{ padding: '7px 12px', borderRadius: 999, background: '#EEF3F1', color: '#8AA29B', fontSize: 13, fontWeight: 600 }}>{n}</span>
              ))}
            </div>
          </>
        ) : (
          <>
            <button type="button" className="chip" style={{ alignSelf: 'flex-start' }} onClick={() => setTown(null)}>← {t('back')}</button>
            <button type="button" className="list-row" onClick={() => pick(null)}>
              <Icon name="pin" size={18} /><span style={{ flex: 1, fontWeight: 700 }}>{t('wholeTown', { town: town.label })}</span>
            </button>
            <p className="help" style={{ margin: '4px 0 0', fontWeight: 700 }}>{t('zoneTitle')}</p>
            <div role="listbox" aria-label={t('zoneTitle')}>
              {ordered.map((z) => (
                <button key={z} type="button" role="option" aria-selected={false} className="list-row" onClick={() => pick(z)}>
                  <span style={{ flex: 1 }}>{z}</span>
                </button>
              ))}
            </div>
          </>
        )}
        <p className="help">{t('privacy')}</p>
      </div>
    </Sheet>
  );
}
