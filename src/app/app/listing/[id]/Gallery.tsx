'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Icon, type IconName } from '@/components/Icon';
import { FavButton } from '../../_a/ACard';

/** Photo carousel with the overlay buttons of the prototype (back, share, favourite) and the dots. */
export function Gallery({ listingId, photos, title, sold, art, fav, signedIn, showFav }: {
  listingId: string; photos: string[]; title: string; sold: boolean; art: { icon: IconName; c1: string; c2: string } | null; fav: boolean; signedIn: boolean; showFav: boolean;
}) {
  const t = useTranslations('listing');
  const ta = useTranslations('appSearch');
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const n = Math.max(1, photos.length);
  const share = async () => {
    const url = location.href;
    if (navigator.share) { try { await navigator.share({ title, url }); } catch { /* cancelled */ } } else await navigator.clipboard?.writeText(url);
  };
  return (
    <div className="a-hero">
      <div className="gal" ref={box} onScroll={(e) => { const el = e.currentTarget; setI(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); }}>
        {photos.length ? photos.map((u, k) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={u} src={u} alt={k === 0 ? title : ''} width={600} height={450} loading={k === 0 ? 'eager' : 'lazy'} decoding="async" style={{ opacity: sold ? 0.5 : 1 }} />
        )) : (
          <div className="art" style={{ background: art ? `linear-gradient(157deg,${art.c1},${art.c2})` : '#DCE6E3', color: '#fff', borderRadius: 0 }}>
            <span className="bub" style={{ width: 306, height: 306, left: -61, top: -119 }} /><span className="bub" style={{ width: 170, height: 170, right: -34, bottom: -51 }} />
            {art && <span className="big" style={{ color: '#fff', display: 'flex' }}><Icon name={art.icon} size={143} stroke={1.6} /></span>}
          </div>)}
      </div>
      <div className="overlay">
        <button type="button" className="ib solid" aria-label={ta('back')} onClick={() => (window.history.length > 1 ? router.back() : router.push('/app/search'))}><Icon name="back" size={22} /></button>
        <span style={{ flex: 1 }} />
        <button type="button" className="ib solid" aria-label={t('share')} onClick={share}><Icon name="share" size={22} /></button>
        {showFav && <FavButton listingId={listingId} on={fav} signedIn={signedIn} className="ib solid" size={22} />}
      </div>
      {n > 1 && (
        <div className="dots">
          {Array.from({ length: n }, (_, k) => (
            <button key={k} type="button" aria-label={`${ta('photo')} ${k + 1}`} onClick={() => box.current?.scrollTo({ left: k * box.current.clientWidth, behavior: 'smooth' })} style={{ all: 'unset', cursor: 'pointer', padding: '6px 0' }}>
              <i className={k === i ? 'on' : ''} />
            </button>))}
        </div>)}
    </div>
  );
}
