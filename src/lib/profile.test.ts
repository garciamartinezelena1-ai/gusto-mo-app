import { expect, it } from 'vitest';
import { cleanAbout, ratingSummary, validName } from './profile';
it('rating is null without reviews and rounds to one decimal', () => {
  expect(ratingSummary([])).toBeNull();
  expect(ratingSummary([{ stars: 5 }, { stars: 4 }, { stars: 4 }])).toEqual({ average: 4.3, count: 3 });
});
it('validates names and trims about', () => {
  expect(validName(' A ')).toBe(false); expect(validName('Ana')).toBe(true); expect(validName('x'.repeat(51))).toBe(false);
  expect(cleanAbout('  hi  \n there ')).toBe('hi\n there');
  expect(cleanAbout('y'.repeat(400)).length).toBe(300);
});
