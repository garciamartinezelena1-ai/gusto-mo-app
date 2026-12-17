'use client';
import { useEffect, useState } from 'react';

/** The rotating word in the headline ("Gusto mo ng [surfboard]?"). Static when the visitor prefers reduced motion. */
export function PgRot({ words }: { words: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => setI((n) => n + 1), 2300);
    return () => clearInterval(id);
  }, []);
  return <span className="rot"><span key={i}>{words[i % words.length]}</span></span>;
}
