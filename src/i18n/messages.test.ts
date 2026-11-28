import { describe, expect, it } from 'vitest';
import tl from '../../messages/ui/tl.json';
import en from '../../messages/ui/en.json';
import es from '../../messages/ui/es.json';
import ctl from '../../messages/catalog/tl.json';
import cen from '../../messages/catalog/en.json';
import ces from '../../messages/catalog/es.json';
import cats from '../data/categories.json';

const keys = (o: unknown, p = ''): string[] =>
  typeof o === 'object' && o !== null
    ? Object.entries(o).flatMap(([k, v]) => keys(v, p ? `${p}.${k}` : k))
    : [p];

describe('translations', () => {
  it('ui: tl/en/es have identical keys', () => {
    expect(keys(en).sort()).toEqual(keys(tl).sort());
    expect(keys(es).sort()).toEqual(keys(tl).sort());
  });
  it('catalog: tl/en/es have identical keys', () => {
    expect(keys(cen).sort()).toEqual(keys(ctl).sort());
    expect(keys(ces).sort()).toEqual(keys(ctl).sort());
  });
  it('every category and subcategory has a label', () => {
    for (const c of cats) {
      expect((ctl.categories as Record<string, string>)[c.id], c.id).toBeTruthy();
      for (const s of c.subs) expect((ctl.subcategories as Record<string, Record<string, string>>)[c.id]?.[s], `${c.id}.${s}`).toBeTruthy();
    }
  });
  it('no emojis anywhere in the UI copy', () => {
    const all = JSON.stringify([tl, en, es, ctl, cen, ces]);
    expect(/\p{Extended_Pictographic}/u.test(all)).toBe(false);
  });
});
