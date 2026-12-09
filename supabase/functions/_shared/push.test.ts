import { expect, it } from 'vitest';
import { asLocale, buildMessage, isDeadToken, safeLink } from './push';

it('localises the title and keeps links inside the app', () => {
  expect(buildMessage('t', { type: 'new_offer', body: 'Surfboard', link: '/chat/1', priority: 1 }, 'es').message.notification.title).toBe('Oferta nueva');
  expect(buildMessage('t', { type: 'unknown' }, 'en').message.notification.title).toBe('Gusto Mo');
  expect(buildMessage('t', { type: 'new_offer', link: 'https://evil.example' }, 'en').message.data.link).toBe('/');
  expect(safeLink('//evil')).toBe('/');
});
it('prioritises offers over chatter and truncates long text', () => {
  expect(buildMessage('t', { type: 'new_offer', priority: 1 }, 'en').message.android.priority).toBe('HIGH');
  expect(buildMessage('t', { type: 'new_message', priority: 0 }, 'en').message.android.priority).toBe('NORMAL');
  expect(buildMessage('t', { type: 'new_message', body: 'x'.repeat(500) }, 'en').message.notification.body.length).toBe(120);
});
it('defaults the language to Tagalog and detects dead tokens', () => {
  expect(asLocale('fr')).toBe('tl'); expect(asLocale('es')).toBe('es');
  expect(isDeadToken(404, '')).toBe(true);
  expect(isDeadToken(400, '{"error":{"details":[{"errorCode":"UNREGISTERED"}]}}')).toBe(true);
  expect(isDeadToken(500, 'oops')).toBe(false);
});
