import { describe, expect, it } from 'vitest';
import { QUICK_REPLIES, discountPercent, effectiveStatus, mergeById, offerActions, parsePesos, type Offer } from './chat';

const base: Offer = {
  id: 'o1', listing_id: 'l1', buyer_id: 'B', seller_id: 'S', conversation_id: 'c1', parent_offer_id: null, made_by: 'buyer',
  original_price_centavos: 650000, offer_price_centavos: 500000, message: null, status: 'PENDING',
  created_at: '2026-01-01T00:00:00Z', expires_at: '2026-01-03T00:00:00Z',
};
const before = Date.parse('2026-01-02T00:00:00Z');
const after = Date.parse('2026-01-04T00:00:00Z');

describe('quick replies', () => {
  it('matches the brief and has no meetup shortcut', () => {
    expect(QUICK_REPLIES.buyer).toEqual(['Available pa po?', 'Last price po?', 'Pwede GCash?', 'Pa-reserve po?']);
    expect(QUICK_REPLIES.seller).toEqual(['Available pa po', 'Fixed price na po']);
    expect(JSON.stringify(QUICK_REPLIES).toLowerCase()).not.toContain('meet');
  });
});

describe('effectiveStatus', () => {
  it('turns an overdue PENDING offer into EXPIRED', () => {
    expect(effectiveStatus(base, before)).toBe('PENDING');
    expect(effectiveStatus(base, after)).toBe('EXPIRED');
  });
  it('leaves final states alone', () => expect(effectiveStatus({ ...base, status: 'ACCEPTED' }, after)).toBe('ACCEPTED'));
});

describe('offerActions', () => {
  it('buyer offer: the seller can accept, decline or counter; the buyer can only cancel', () => {
    expect(offerActions(base, 'S', before)).toEqual({ accept: true, decline: true, counter: true, cancel: false });
    expect(offerActions(base, 'B', before)).toEqual({ accept: false, decline: false, counter: false, cancel: true });
  });
  it('seller counter-offer: roles flip', () => {
    const counter = { ...base, made_by: 'seller' as const };
    expect(offerActions(counter, 'B', before).accept).toBe(true);
    expect(offerActions(counter, 'S', before).cancel).toBe(true);
  });
  it('nobody can act on a stranger, a finished offer or an expired one', () => {
    expect(offerActions(base, 'X', before)).toEqual({ accept: false, decline: false, counter: false, cancel: false });
    expect(offerActions({ ...base, status: 'DECLINED' }, 'S', before).accept).toBe(false);
    expect(offerActions(base, 'S', after).accept).toBe(false);
  });
});

describe('parsePesos', () => {
  it.each([['4500', 450000], ['4,500', 450000], ['₱ 4 500', 450000], ['4500.5', 450050]])('accepts %s', (v, c) =>
    expect(parsePesos(v, 650000)).toEqual({ ok: true, centavos: c }));
  it('rejects empty, junk, zero and amounts at or above the price', () => {
    expect(parsePesos('', 650000)).toEqual({ ok: false, reason: 'empty' });
    expect(parsePesos('abc', 650000)).toEqual({ ok: false, reason: 'invalid' });
    expect(parsePesos('0', 650000)).toEqual({ ok: false, reason: 'invalid' });
    expect(parsePesos('-5', 650000)).toEqual({ ok: false, reason: 'invalid' });
    expect(parsePesos('6500', 650000)).toEqual({ ok: false, reason: 'too_high' });
    expect(parsePesos('7000', 650000)).toEqual({ ok: false, reason: 'too_high' });
  });
});

describe('discountPercent and mergeById', () => {
  it('computes the discount', () => expect(discountPercent(500000, 650000)).toBe(23));
  it('merges, replaces and sorts by time without duplicates', () => {
    const a = { id: '1', created_at: '2026-01-01T10:00:00Z', v: 'a' };
    const b = { id: '2', created_at: '2026-01-01T09:00:00Z', v: 'b' };
    const out = mergeById([a], [b, { ...a, v: 'a2' }]);
    expect(out.map((x) => x.id)).toEqual(['2', '1']);
    expect(out[1].v).toBe('a2');
  });
});
