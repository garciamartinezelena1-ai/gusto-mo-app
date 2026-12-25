import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { findMissing } from './i18nKeys';

describe('/app translation keys', () => {
  it('every static t() key used in src/app/app exists in tl, en and es', () => {
    const { missing, checked } = findMissing(process.cwd());
    expect(checked).toBeGreaterThan(300);
    expect(missing.map((m) => `${m.locale} ${m.ns}.${m.key} (${m.file}:${m.line})`)).toEqual([]);
  });
});

describe('/app message files', () => {
  const read = (l: string) => JSON.parse(fs.readFileSync(path.join(process.cwd(), 'messages/ui', `${l}.json`), 'utf8')) as Record<string, unknown>;
  const flat = (o: unknown, p = ''): string[] => (o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o).flatMap(([k, v]) => flat(v, `${p}${k}.`)) : [p.slice(0, -1)]);
  it('tl, en and es have exactly the same keys', () => {
    const [tl, en, es] = ['tl', 'en', 'es'].map((l) => new Set(flat(read(l))));
    expect([...en].filter((k) => !tl.has(k))).toEqual([]);
    expect([...en].filter((k) => !es.has(k))).toEqual([]);
    expect([...tl].filter((k) => !en.has(k))).toEqual([]);
    expect([...es].filter((k) => !en.has(k))).toEqual([]);
  });
  it('app namespaces keep the same {placeholders} in every language', () => {
    const ph = (s: unknown) => (typeof s === 'string' ? [...new Set((s.match(/\{\w+(?=[,}])/g) ?? []))].sort().join(',') : '');
    const get = (o: Record<string, unknown>, k: string) => k.split('.').reduce<unknown>((a, x) => (a as Record<string, unknown> | undefined)?.[x], o);
    const [tl, en, es] = ['tl', 'en', 'es'].map(read);
    const bad = flat(en).filter((k) => /^app/.test(k)).filter((k) => ph(get(tl, k)) !== ph(get(en, k)) || ph(get(es, k)) !== ph(get(en, k)));
    expect(bad).toEqual([]);
  });
});
