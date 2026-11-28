// Webhook signature verification (Web Crypto: works in Deno Edge Functions and in Node/Vitest).
// PayMongo format (verify against current PayMongo docs before going live): header
//   Paymongo-Signature: t=<unix>,te=<test hmac>,li=<live hmac>
// where hmac = HMAC_SHA256_hex(secret, `${t}.${rawBody}`). We reject stale timestamps to limit replay.
const enc = new TextEncoder();

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyPaymongoSignature(opts: {
  header: string | null; rawBody: string; secret: string; live: boolean; nowSeconds?: number; toleranceSeconds?: number;
}): Promise<boolean> {
  if (!opts.header || !opts.secret) return false;
  const parts = Object.fromEntries(opts.header.split(',').map((p) => p.trim().split('=', 2) as [string, string]));
  const t = parts['t'];
  const provided = opts.live ? parts['li'] : parts['te'];
  if (!t || !provided || !/^\d+$/.test(t)) return false;
  const now = opts.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - Number(t)) > (opts.toleranceSeconds ?? 300)) return false;
  return safeEqual(await hmacHex(opts.secret, `${t}.${opts.rawBody}`), provided);
}
export { hmacHex as _hmacHexForTests };
