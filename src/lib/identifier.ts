// Single "mobile number or email" field: detect which one the user typed and normalise it for Supabase OTP.
export type Identifier =
  | { kind: 'email'; value: string }
  | { kind: 'phone'; value: string } // E.164, e.g. +639171234567
  | { kind: 'invalid' };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function parseIdentifier(raw: string): Identifier {
  const s = raw.trim();
  if (!s) return { kind: 'invalid' };
  if (s.includes('@')) return EMAIL.test(s) ? { kind: 'email', value: s.toLowerCase() } : { kind: 'invalid' };
  const digits = s.replace(/[\s\-().]/g, '');
  if (!/^\+?\d+$/.test(digits)) return { kind: 'invalid' };
  // Philippine mobile formats: 09XXXXXXXXX, 9XXXXXXXXX, 639XXXXXXXXX, +639XXXXXXXXX
  const m = /^(?:\+?63|0)?(9\d{9})$/.exec(digits);
  if (m) return { kind: 'phone', value: `+63${m[1]}` };
  // Foreign numbers must be explicit international format.
  if (/^\+[1-9]\d{7,14}$/.test(digits)) return { kind: 'phone', value: digits };
  return { kind: 'invalid' };
}
