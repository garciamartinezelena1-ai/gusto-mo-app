'use client';
import { useState } from 'react';

/** Segmented tabs (prototype `.tabs`): the panels are rendered by the server, this only decides which one is visible. */
export function Tabs({ tabs, panels, initial = 0 }: { tabs: string[]; panels: React.ReactNode[]; initial?: number }) {
  const [i, setI] = useState(initial);
  return (
    <>
      <div className="tabs" role="tablist" style={{ margin: '16px 16px 12px' }}>
        {tabs.map((l, k) => <button key={l} type="button" role="tab" aria-selected={i === k} className={i === k ? 'on' : ''} onClick={() => setI(k)}>{l}</button>)}
      </div>
      <div role="tabpanel">{panels[i]}</div>
    </>
  );
}
