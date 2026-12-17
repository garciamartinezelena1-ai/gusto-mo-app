'use client';
import { useState } from 'react';
import { Icon, type IconName } from '@/components/Icon';

/** Big photo with arrows and thumbnails, as in the design. No photo: category icon tile. */
export function PgGallery({ photos, title, icon, dim }: { photos: string[]; title: string; icon: IconName; dim: boolean }) {
  const [i, setI] = useState(0);
  const n = photos.length;
  const nav = (d: number) => setI((i + d + n) % n);
  return (
    <>
      <div style={{ position: 'relative' }}>
        {n ? <div className="art" role="img" aria-label={title} style={{ height: 480, borderRadius: 24, background: `#DCE6E3 url(${photos[i]}) center/cover`, opacity: dim ? 0.6 : 1 }} />
          : <div className="art still" style={{ height: 480, borderRadius: 24, background: '#F2F1ED', ['--tf' as string]: '#0F1D1A' }}><Icon name={icon} size={120} stroke={0.9} /></div>}
        {n > 1 && <>
          <button type="button" className="hbtn" style={{ position: 'absolute', left: 14, top: '50%', background: 'var(--card)' }} onClick={() => nav(-1)} aria-label="Prev"><Icon name="back" /></button>
          <button type="button" className="hbtn" style={{ position: 'absolute', right: 14, top: '50%', background: 'var(--card)' }} onClick={() => nav(1)} aria-label="Next"><Icon name="next" /></button>
        </>}
      </div>
      {n > 1 && <div className="thumbs">{photos.map((p, k) => (
        <button key={p} type="button" className={i === k ? 'on' : ''} onClick={() => setI(k)} aria-label={`${k + 1}`}><span style={{ display: 'block', width: '100%', height: '100%', background: `url(${p}) center/cover` }} /></button>
      ))}</div>}
    </>
  );
}
