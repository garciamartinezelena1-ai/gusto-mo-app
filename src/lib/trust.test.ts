import { describe, expect, it } from 'vitest';
import { REPORT_REASONS, actionsFor, checkReport } from './trust';

describe('report reasons', () => {
  it('match the brief', () => expect([...REPORT_REASONS]).toEqual(['scam', 'fake', 'inappropriate', 'prohibited', 'spam', 'other']));
});
describe('checkReport', () => {
  it('"other" needs a description of at least 3 characters', () => {
    expect(checkReport('other', '')).toEqual({ ok: false, error: 'text_required' });
    expect(checkReport('other', ' ab ')).toEqual({ ok: false, error: 'text_required' });
    expect(checkReport('other', 'Asked for GCash first')).toEqual({ ok: true, details: 'Asked for GCash first' });
  });
  it('other reasons work with or without text', () => {
    expect(checkReport('scam', '')).toEqual({ ok: true, details: null });
    expect(checkReport('spam', '  repeated posts ')).toEqual({ ok: true, details: 'repeated posts' });
  });
  it('rejects very long text', () => expect(checkReport('scam', 'x'.repeat(1001))).toEqual({ ok: false, error: 'too_long' }));
});
describe('actionsFor', () => {
  it('offers listing actions only on listing reports', () => {
    expect(actionsFor('listing')).toContain('remove');
    expect(actionsFor('user')).not.toContain('remove');
    expect(actionsFor('user')).toContain('ban');
  });
});
