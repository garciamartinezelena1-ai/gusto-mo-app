'use client';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

/** Six-digit one-time-code input: auto-advance, backspace, paste of the whole code, iOS/Android SMS autofill. */
export function OtpBoxes({ onComplete, disabled, resetKey = 0, label }: { onComplete: (code: string) => void; disabled?: boolean; resetKey?: number; label: string }) {
  const t = useTranslations('auth');
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''));
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => { setDigits(Array(6).fill('')); const id = setTimeout(() => refs.current[0]?.focus(), 50); return () => clearTimeout(id); }, [resetKey]);

  const onDigit = (i: number, v: string) => {
    const clean = v.replace(/\D/g, '');
    if (clean.length > 1) {
      const next = clean.slice(0, 6).split('').concat(Array(6).fill('')).slice(0, 6);
      setDigits(next);
      if (clean.length >= 6) onComplete(clean.slice(0, 6));
      return;
    }
    const next = [...digits]; next[i] = clean; setDigits(next);
    if (clean && i < 5) refs.current[i + 1]?.focus();
    if (next.every(Boolean)) onComplete(next.join(''));
  };

  return (
    <div className="otp" role="group" aria-label={label}>
      {digits.map((d, i) => (
        <input key={i} ref={(el) => { refs.current[i] = el; }} className="input" inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={i === 0 ? 6 : 1} value={d} aria-label={t('digit', { n: i + 1 })} disabled={disabled}
          onChange={(e) => onDigit(i, e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus(); }} />
      ))}
    </div>
  );
}
