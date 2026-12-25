// Static check helper: every t('key') used under src/app/app must exist in tl/en/es.
import fs from 'node:fs';
import path from 'node:path';

export type Missing = { file: string; line: number; ns: string; key: string; locale: string };

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(tsx?|ts)$/.test(e.name) && !/\.test\./.test(e.name)) out.push(p);
  }
  return out;
}

function has(obj: unknown, dotted: string): boolean {
  let cur: unknown = obj;
  for (const part of dotted.split('.')) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) cur = (cur as Record<string, unknown>)[part];
    else return false;
  }
  return cur !== undefined;
}

export function findMissing(root: string): { missing: Missing[]; checked: number } {
  const messages: Record<string, unknown> = {};
  for (const l of ['tl', 'en', 'es']) messages[l] = JSON.parse(fs.readFileSync(path.join(root, 'messages/ui', `${l}.json`), 'utf8'));
  const missing: Missing[] = [];
  let checked = 0;
  for (const file of walk(path.join(root, 'src/app/app'))) {
    const src = fs.readFileSync(file, 'utf8');
    const decl: { name: string; ns: string; pos: number }[] = [];
    for (const m of src.matchAll(/\b(\w+)\s*=\s*(?:await\s+)?(?:useTranslations|getTranslations)\(\s*(?:['"]([\w.]+)['"])?\s*\)/g)) decl.push({ name: m[1], ns: m[2] ?? '', pos: m.index ?? 0 });
    const calls: { ns: string; key: string; pos: number }[] = [];
    for (const m of src.matchAll(/\b(\w+)(?:\.(?:rich|has|raw|markup))?\(\s*(['"])([\w.]+)\2/g)) {
      const pos = m.index ?? 0;
      const d = [...decl].filter((x) => x.name === m[1] && x.pos < pos).pop();
      if (d) calls.push({ ns: d.ns, key: m[3], pos });
    }
    for (const m of src.matchAll(/\(\s*await\s+getTranslations\(\s*['"]([\w.]+)['"]\s*\)\s*\)\(\s*['"]([\w.]+)['"]/g)) calls.push({ ns: m[1], key: m[2], pos: m.index ?? 0 });
    for (const c of calls) {
      checked++;
      const full = c.ns ? `${c.ns}.${c.key}` : c.key;
      for (const l of ['tl', 'en', 'es']) {
        if (!has(messages[l], full)) missing.push({ file: path.relative(root, file), line: src.slice(0, c.pos).split('\n').length, ns: c.ns, key: c.key, locale: l });
      }
    }
  }
  return { missing, checked };
}
