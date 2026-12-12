import { beforeEach, expect, it } from 'vitest';
import { _resetThrottle, allow } from './throttle';
beforeEach(_resetThrottle);
it('lets one call through per window and per key', () => {
  expect(allow('u1', 10_000, 0)).toBe(true);
  expect(allow('u1', 10_000, 5_000)).toBe(false);
  expect(allow('u2', 10_000, 5_000)).toBe(true);
  expect(allow('u1', 10_000, 10_001)).toBe(true);
});
