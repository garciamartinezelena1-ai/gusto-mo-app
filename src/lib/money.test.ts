import { describe, expect, it } from 'vitest';
import { commissionPreview, formatPeso, toCentavos } from './money';

describe('money', () => {
  it('converts pesos to centavos without float drift', () => expect(toCentavos(19.99)).toBe(1999));
  it('formats pesos', () => expect(formatPeso(650000)).toMatch(/6,500/));
  it('previews 5% commission', () => expect(commissionPreview(650000)).toBe(32500));
});
