// Wrapper for `cap sync`: writes the branded "no connection" page (with the real server URL baked in for its Retry
// button) and then syncs. Run: CAP_SERVER_URL=https://your-domain npm run cap:sync
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const root = new URL('..', import.meta.url).pathname;
const url = process.env.CAP_SERVER_URL ?? '';
if (url && !/^https:\/\/[^\s'"<>]+$/.test(url)) { console.error('CAP_SERVER_URL must be a plain https:// URL'); process.exit(1); }
const tpl = fs.readFileSync(`${root}cap-www/error.tpl.html`, 'utf8');
fs.writeFileSync(`${root}cap-www/error.html`, tpl.replace('__SERVER_URL__', url || ''));
console.log(url ? `Server URL: ${url}` : 'WARNING: CAP_SERVER_URL is not set; the app will show only the local placeholder.');
const r = spawnSync('npx', ['cap', 'sync'], { cwd: root, stdio: 'inherit', env: process.env });
process.exit(r.status ?? 1);
