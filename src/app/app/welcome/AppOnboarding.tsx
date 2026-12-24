'use client';
import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Icon, type IconName } from '@/components/Icon';
import { Wordmark } from '@/components/Logo';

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
        padding: 'calc(16px + env(safe-area-inset-top)) 24px calc(24px + env(safe-area-inset-bottom))',
        background: 'linear-gradient(170deg, #00C2A8 0%, #008F7A 100%)' }}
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
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative' }}>
        {i > 0 ? (
          <button type="button" className="icon-btn" style={{ color: '#fff' }} onClick={() => setI(i - 1)} aria-label={c('back')}><Icon name="back" /></button>
        ) : <span style={{ width: 44 }} />}
        <Wordmark size={22} light />
        <span style={{ width: 44 }} />
      </div>

      <div key={i} className="rise" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 20, position: 'relative' }}>
        <span style={{ width: 88, height: 88, borderRadius: 28, background: 'rgba(255,255,255,.18)', display: 'grid', placeItems: 'center' }}>
          <Icon name={ICONS[i]} size={44} stroke={1.8} />
        </span>
        <h1 className="brand-font" style={{ fontSize: 30, lineHeight: 1.15, fontWeight: 700 }}>{t(`slides.${i}.title`)}</h1>
        <p style={{ fontSize: 17, lineHeight: 1.5, opacity: 0.92, margin: 0 }}>{t(`slides.${i}.text`)}</p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, position: 'relative' }}>
        <div role="tablist" style={{ display: 'flex', justifyContent: 'center', gap: 4 }}>
          {[0, 1, 2].map((n) => (
            <button key={n} type="button" className="dot-hit" onClick={() => setI(n)} aria-label={t('goTo', { n: n + 1 })}>
              <span aria-current={n === i} style={{ display: 'block', width: n === i ? 22 : 8, height: 8, borderRadius: 4, background: n === i ? '#fff' : 'rgba(255,255,255,.45)', position: 'static', transition: 'width .2s' }} />
            </button>
          ))}
        </div>
        <button type="button" className="btn" style={{ background: '#fff', color: 'var(--brand-deep)' }}
          onClick={() => (last ? finish('/app/signin') : setI(i + 1))}>{last ? t('start') : t('next')}</button>
        <button type="button" className="btn" style={{ background: 'transparent', color: '#fff', boxShadow: 'none' }} onClick={() => finish('/app')}>{t('browse')}</button>
      </div>
    </main>
  );
}
