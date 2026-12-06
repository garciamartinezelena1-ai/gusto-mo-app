// Simple load test. Usage: node scripts/loadtest.mjs https://your-domain [seconds=15] [connections=50] [anon|live|both]
// Measures the public home page (anonymous = cached feed) and the same page with a fake session cookie (uncached path).
// Use it against a STAGING deployment, never production at peak hours. Numbers depend heavily on where you run it from.
import autocannon from 'autocannon';
const [base, secs = '15', conns = '50', only = 'both'] = process.argv.slice(2);
if (!base) { console.error('usage: node scripts/loadtest.mjs <base-url> [seconds] [connections]'); process.exit(1); }
const run = (title, headers) => new Promise((resolve) => {
  autocannon({ url: base, duration: Number(secs), connections: Number(conns), headers }, (err, r) => {
    if (err) throw err;
    const non2xx = r.non2xx;
    console.log(`${title}: ${Math.round(r.requests.average)} req/s avg | latency p50 ${r.latency.p50} ms, p97.5 ${r.latency.p97_5} ms, p99 ${r.latency.p99} ms | errors ${r.errors} | non-2xx ${non2xx} | total ${r.requests.total}`);
    resolve(r);
  });
});
if (only !== 'live') await run('Anonymous (cached feed)  ', { cookie: 'gm_intro=1; gm_locale=en' });
if (only !== 'anon') await run('Signed-in style (live DB)', { cookie: 'gm_intro=1; gm_locale=en; sb-load-auth-token=base64-eyJ4IjoxfQ' });
