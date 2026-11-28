import places from '@/data/palawan-places.json';

export type Town = { name: string; lat: number; lng: number; barangays: string[] };
export const TOWNS = places as Town[];

const rad = (d: number) => (d * Math.PI) / 180;
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Privacy: GPS / map pins are reduced to a town ON THE DEVICE. Only the town name is ever stored or sent. */
export function nearestTown(point: { lat: number; lng: number }, towns: Town[] = TOWNS): { town: Town; km: number } {
  let best = towns[0], bestKm = Infinity;
  for (const t of towns) {
    const km = distanceKm(point, t);
    if (km < bestKm) { best = t; bestKm = km; }
  }
  return { town: best, km: bestKm };
}

export const NEAR_RADII_KM = [10, 50, 150] as const;

/** Normalised, accent-insensitive match used by the searchable place picker. */
const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export function searchPlaces(query: string, towns: Town[] = TOWNS, limit = 40) {
  const q = norm(query.trim());
  const out: { town: string; barangay?: string }[] = [];
  for (const t of towns) {
    if (!q || norm(t.name).includes(q)) out.push({ town: t.name });
    for (const b of t.barangays) if (q && (norm(b).includes(q) || norm(`${b} ${t.name}`).includes(q))) out.push({ town: t.name, barangay: b });
    if (out.length >= limit) break;
  }
  return out.slice(0, limit);
}
