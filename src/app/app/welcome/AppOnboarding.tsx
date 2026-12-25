'use client';
import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Icon, type IconName } from '@/components/Icon';
import { LogoMark } from '@/components/Logo';

const ICONS: IconName[] = ['search', 'cam', 'chat'];

export function AppOnboarding() {
  const t = useTranslations('onboarding');
  const c = useTranslations('common');
  const [i, setI] = useState(0);
  const startX = useRef<number | null>(null);
  const last = i === 2;
  // Hard navigation: the client router may have cached the pre-cookie redirect of '/' -> '/welcome'.
  const finish = (to: string) => {
    document.cookie = 'gm_intro=1; path=/; max-age=31536000; SameSite=Lax'; // not sensitive: only skips the intro
    window.location.assign(to);
  };

  return (
    <main
      className="rise"
      style={{ flex: 1, minHeight: 0, color: '#fff', display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden',
        padding: 'calc(40px + env(safe-area-inset-top)) 28px calc(30px + env(safe-area-inset-bottom))',
        background: 'linear-gradient(170deg,#00C2A8 0%,#00957F 60%,#007A68 100%)' }}
      onTouchStart={(e) => { startX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (startX.current === null) return;
        const dx = e.changedTouches[0].clientX - startX.current;
        if (dx < -50) setI((v) => Math.min(2, v + 1));
        if (dx > 50) setI((v) => Math.max(0, v - 1));
        startX.current = null;
      }}
    >
      <span aria-hidden style={{ position: 'absolute', width: 420, height: 420, borderRadius: '50%', background: 'rgba(255,255,255,.08)', top: -140, right: -160 }} />
      <span aria-hidden style={{ position: 'absolute', width: 260, height: 260, borderRadius: '50%', background: 'rgba(255,255,255,.07)', bottom: 120, left: -120 }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, position: 'relative', minHeight: 44 }}>
        {i > 0 && <button type="button" className="icon-btn" style={{ color: '#fff', background: 'rgba(255,255,255,.16)', border: 0, borderRadius: 12, width: 40, height: 40, display: 'grid', placeItems: 'center' }} onClick={() => setI(i - 1)} aria-label={c('back')}><Icon name="back" size={22} /></button>}
        <LogoMark size={44} light />
        <span className="disp" style={{ fontSize: 28 }}>Gusto Mo</span>
      </div>

      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
        <div key={`i${i}`} className="rise" style={{ width: 210, height: 210, borderRadius: 60, background: 'rgba(255,255,255,.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: 'rotate(-6deg)' }}>
          <div style={{ width: 150, height: 150, borderRadius: 44, background: '#fff', color: 'var(--b)', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: 'rotate(6deg)', boxShadow: '0 20px 40px rgba(0,0,0,.18)' }}>
            <Icon name={ICONS[i]} size={72} stroke={1.8} />
          </div>
        </div>
      </div>
      <div key={i} className="rise" style={{ position: 'relative' }}>
        <h1 className="disp" style={{ fontSize: 34, lineHeight: 1.08, margin: '0 0 12px' }}>{t(`slides.${i}.title`)}</h1>
        <p style={{ margin: '0 0 26px', fontSize: 16, lineHeight: 1.5, color: '#E6FBF7' }}>{t(`slides.${i}.text`)}</p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', position: 'relative' }}>
        <div role="tablist" style={{ display: 'flex', gap: 6, marginBottom: 22 }}>
          {[0, 1, 2].map((n) => (
            <button key={n} type="button" role="tab" aria-selected={n === i} className="dot-hit" onClick={() => setI(n)} aria-label={t('goTo', { n: n + 1 })} style={{ background: 'none', border: 0, padding: '8px 0', cursor: 'pointer' }}>
              <span aria-current={n === i} style={{ display: 'block', width: 22, height: 8, borderRadius: 4, background: n === i ? '#fff' : 'rgba(255,255,255,.4)' }} />
            </button>
          ))}
        </div>
        <button type="button" className="btn" style={{ background: '#fff', color: 'var(--bb)' }}
          onClick={() => (last ? finish('/app/signin') : setI(i + 1))}>{last ? t('start') : t('next')}</button>
        <button type="button" className="btn" style={{ background: 'none', color: '#fff', marginTop: 6, height: 44, boxShadow: 'none' }} onClick={() => finish('/app')}>{t('browse')}</button>
      </div>
    </main>
  );
}
