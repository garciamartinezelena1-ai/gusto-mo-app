// Checks everything that must be in place before building the Android / iOS apps. Run: npm run cap:doctor
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const has = (p) => fs.existsSync(path.join(root, p));
const read = (p) => (has(p) ? fs.readFileSync(path.join(root, p), 'utf8') : '');
const env = { ...Object.fromEntries(read('.env.local').split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.split('=')[0], l.slice(l.indexOf('=') + 1).trim()])), ...process.env };
const rows = [];
const check = (ok, label, fix, level = 'REQUIRED') => rows.push({ ok, label, fix, level });

check(Boolean(env.CAP_SERVER_URL?.startsWith('https://')), 'CAP_SERVER_URL points to the deployed https web app', 'Deploy the web app (Vercel) and run: CAP_SERVER_URL=https://your-domain npm run cap:sync');
check(Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY), 'Supabase URL and anon key are set (.env.local / Vercel)', 'Copy .env.example to .env.local and fill the two public values');
check(has('android/app/google-services.json'), 'android/app/google-services.json (Firebase) present', 'Firebase console > Project settings > Android app (com.gustomoph.app) > download google-services.json', 'PUSH');
check(has('android/keystore.properties'), 'android/keystore.properties present (release signing)', 'Create the upload keystore (docs/PUBLICAR_ANDROID_IOS.md, section Android) and the properties file', 'PLAY');
rows.push({ ok: null, label: 'iOS push: APNs key uploaded to Firebase + Push capability enabled in Xcode', fix: 'Xcode > App target > Signing & Capabilities > + Capability > Push Notifications; upload the .p8 key in Firebase', level: 'MANUAL' });
const cfg = read('capacitor.config.ts');
check(!/appId: 'com\.gustomoph\.app'/.test(cfg) || env.APP_ID_CONFIRMED === 'yes', "appId confirmed (com.gustomoph.app proposed; permanent once uploaded to Google Play)", 'Decide the final reverse-domain id, replace it in capacitor.config.ts, android/app/build.gradle, ios project; then set APP_ID_CONFIRMED=yes', 'DECISION');
rows.push({ ok: null, label: 'Privacy policy and terms have real legal text and a support email', fix: 'Replace the draft pages (src/app/privacy, src/app/terms) with lawyer-reviewed text', level: 'MANUAL' });

let missing = 0;
for (const r of rows) {
  console.log(`${r.ok === null ? 'CHECK  ' : r.ok ? 'OK     ' : 'MISSING'}  [${r.level}] ${r.label}`);
  if (r.ok !== true) { console.log(`           -> ${r.fix}`); if (r.level === 'REQUIRED' && r.ok === false) missing++; }
}
console.log(missing ? `\n${missing} required item(s) missing.` : '\nRequired items are in place.');
process.exit(missing ? 1 : 0);
