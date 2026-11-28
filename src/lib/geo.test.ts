import { describe, expect, it } from 'vitest';
import { TOWNS, nearestTown, searchPlaces, distanceKm } from './geo';

describe('palawan places', () => {
  it('has all 24 municipalities and 433 barangays', () => {
    expect(TOWNS).toHaveLength(24);
    expect(TOWNS.reduce((n, t) => n + t.barangays.length, 0)).toBe(433);
  });
  it('picks the nearest town from a GPS point', () => {
    expect(nearestTown({ lat: 11.2, lng: 119.4 }).town.name).toBe('El Nido');
    expect(nearestTown({ lat: 9.75, lng: 118.73 }).town.name).toBe('Puerto Princesa');
  });
  it('searches accent-insensitively across towns and barangays', () => {
    expect(searchPlaces('espanola').some((r) => r.town === 'Sofronio Española')).toBe(true);
    expect(searchPlaces('xyzzy')).toEqual([]);
  });
  it('computes plausible distances', () => {
    const d = distanceKm({ lat: 11.18, lng: 119.39 }, { lat: 9.74, lng: 118.74 });
    expect(d).toBeGreaterThan(150); expect(d).toBeLessThan(220);
  });
});
