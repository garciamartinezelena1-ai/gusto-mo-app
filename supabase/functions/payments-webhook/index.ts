// PayMongo webhook receiver. UNTESTED AGAINST THE REAL PROVIDER (no account yet). What it does, in order:
//  1. verify the signed header over the RAW body (reject otherwise),
//  2. re-fetch the checkout session from PayMongo with our secret key (never trust the webhook body alone),
//  3. check the amount equals what we stored, mark paid, then call fulfil_payment() (idempotent).
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { verifyPaymongoSignature } from '../_shared/signature.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const raw = await req.text();
  const live = Deno.env.get('PAYMENTS_MODE') === 'live';
  const ok = await verifyPaymongoSignature({ header: req.headers.get('paymongo-signature'), rawBody: raw, secret: Deno.env.get('PAYMONGO_WEBHOOK_SECRET') ?? '', live });
  if (!ok) return new Response('invalid signature', { status: 401 });

  const event = JSON.parse(raw);
  const type: string = event?.data?.attributes?.type ?? '';
  if (type !== 'checkout_session.payment.paid') return new Response('ignored', { status: 200 });
  const sessionId: string | undefined = event.data.attributes.data?.id;
  if (!sessionId) return new Response('bad event', { status: 400 });

  const secretKey = Deno.env.get('PAYMONGO_SECRET_KEY')!;
  const res = await fetch(`https://api.paymongo.com/v1/checkout_sessions/${sessionId}`, { headers: { Authorization: `Basic ${btoa(secretKey + ':')}` } });
  if (!res.ok) return new Response('provider check failed', { status: 502 });
  const session = (await res.json()).data?.attributes;
  const paid = session?.payments?.[0]?.attributes;
  if (!paid || paid.status !== 'paid') return new Response('not paid', { status: 200 });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: pay } = await admin.from('payments').select('id, amount_centavos, status').eq('provider', 'paymongo').eq('provider_ref', sessionId).single();
  if (!pay) return new Response('unknown payment', { status: 404 });
  if (pay.amount_centavos !== paid.amount) return new Response('amount mismatch', { status: 409 }); // PayMongo amounts are in centavos
  await admin.from('payments').update({ status: 'paid', updated_at: new Date().toISOString() }).eq('id', pay.id);
  const { error } = await admin.rpc('fulfil_payment', { p_payment: pay.id });
  return new Response(error ? 'fulfil failed' : 'ok', { status: error ? 500 : 200 });
});
