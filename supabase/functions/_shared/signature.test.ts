import { describe, expect, it } from 'vitest';
import { _hmacHexForTests, verifyPaymongoSignature } from './signature';

const secret = 'whsk_test_secret';
const body = '{"data":{"id":"evt_1"}}';
const t = 1_700_000_000;

describe('verifyPaymongoSignature', () => {
  it('accepts a valid test-mode signature', async () => {
    const te = await _hmacHexForTests(secret, `${t}.${body}`);
    expect(await verifyPaymongoSignature({ header: `t=${t},te=${te},li=`, rawBody: body, secret, live: false, nowSeconds: t + 5 })).toBe(true);
  });
  it('rejects a tampered body', async () => {
    const te = await _hmacHexForTests(secret, `${t}.${body}`);
    expect(await verifyPaymongoSignature({ header: `t=${t},te=${te},li=`, rawBody: body + ' ', secret, live: false, nowSeconds: t })).toBe(false);
  });
  it('rejects the wrong secret, a missing header, and a test signature in live mode', async () => {
    const te = await _hmacHexForTests(secret, `${t}.${body}`);
    expect(await verifyPaymongoSignature({ header: `t=${t},te=${te},li=`, rawBody: body, secret: 'other', live: false, nowSeconds: t })).toBe(false);
    expect(await verifyPaymongoSignature({ header: null, rawBody: body, secret, live: false })).toBe(false);
    expect(await verifyPaymongoSignature({ header: `t=${t},te=${te},li=`, rawBody: body, secret, live: true, nowSeconds: t })).toBe(false);
  });
  it('rejects stale timestamps (replay)', async () => {
    const te = await _hmacHexForTests(secret, `${t}.${body}`);
    expect(await verifyPaymongoSignature({ header: `t=${t},te=${te},li=`, rawBody: body, secret, live: false, nowSeconds: t + 3600 })).toBe(false);
  });
});
