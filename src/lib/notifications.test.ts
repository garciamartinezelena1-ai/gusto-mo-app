import { expect, it } from 'vitest';
import { knownType, safeLink, unreadCount } from './notifications';
it('only follows links inside the app', () => {
  expect(safeLink('/chat/123')).toBe('/chat/123');
  for (const bad of ['https://evil.example', '//evil.example', '\\\\evil', 'javascript:alert(1)', '', null, undefined]) expect(safeLink(bad as string)).toBeNull();
});
it('counts unread and knows types', () => {
  expect(unreadCount([{ read_at: null }, { read_at: 'x' }, { read_at: null }])).toBe(2);
  expect(knownType('new_offer')).toBe(true); expect(knownType('weird')).toBe(false);
});
