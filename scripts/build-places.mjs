// Builds src/data/palawan-places.json from the community `psgc` npm package (names only).
// Usage: npm pack psgc@2.2.0 && tar xzf psgc-2.2.0.tgz && node scripts/build-places.mjs ./package/dist/data
// IMPORTANT: that package is NOT the official PSA release. Before launch, verify against the latest PSA PSGC
// publication (https://psa.gov.ph/classification/psgc) and re-run. Coordinates are approximate municipality centres.
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
if (!dir) throw new Error('pass the psgc data dir');
const load = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const alias = { 'Brookes Point': "Brooke's Point", 'El Nido Bacuit': 'El Nido', 'Puerto Princesa City Capital': 'Puerto Princesa',
  'Rizal Marcos': 'Rizal', 'Sofronio Espanola': 'Sofronio Española' };
// [lng, lat] approximate centres. First 18 come from the approved prototype; the last 6 are approximations to verify.
const centre = { 'El Nido':[119.39,11.18],'Coron':[120.2,12],'Culion':[120.02,11.89],'Linapacan':[119.87,11.49],'Taytay':[119.51,10.82],
  'San Vicente':[119.25,10.53],'Roxas':[119.34,10.32],'Dumaran':[119.77,10.53],'Araceli':[119.99,10.55],'Puerto Princesa':[118.74,9.74],
  'Aborlan':[118.55,9.44],'Narra':[118.4,9.27],'Quezon':[117.99,9.24],'Sofronio Española':[117.97,8.96],"Brooke's Point":[117.83,8.78],
  'Rizal':[117.52,8.88],'Bataraza':[117.62,8.67],'Balabac':[117.06,7.99],
  'Busuanga':[120.05,12.12],'Cuyo':[121.01,10.86],'Agutaya':[120.93,11.15],'Cagayancillo':[121.2,9.65],'Magsaysay':[120.97,10.78],'Kalayaan':[114.28,11.05] };
const munis = load('municipalities.json').filter((m) => m.province === 'Palawan').map((m) => m.name).sort((a, b) => a.localeCompare(b));
const brgy = load('barangays.json').filter((b) => String(b.code).padStart(9, '0').startsWith('1753'));
const out = munis.map((name) => {
  const [lng, lat] = centre[name] ?? [null, null];
  const barangays = brgy.filter((b) => (alias[b.citymun] ?? b.citymun) === name).map((b) => b.name.replace(/\s*\(Pob\.\)/, ' (Poblacion)')).sort((a, b) => a.localeCompare(b));
  return { name, lat, lng, barangays };
});
const total = out.reduce((n, m) => n + m.barangays.length, 0);
console.log(out.length, 'municipalities,', total, 'barangays;', 'without centre:', out.filter((m) => m.lat == null).map((m) => m.name));
fs.writeFileSync(new URL('../src/data/palawan-places.json', import.meta.url), JSON.stringify(out));
