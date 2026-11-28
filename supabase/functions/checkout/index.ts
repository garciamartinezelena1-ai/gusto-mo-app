// POST /functions/v1/checkout  { kind: 'plan'|'boost'|'addon', product_id: string, listing_id?: string }
// The CLIENT NEVER SENDS A PRICE. The price is read from the DB catalogue here, with the service role.
// STATUS: test mode only. 'live' deliberately returns 501 until a PH provider is integrated and reviewed.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const mode = Deno.env.get('PAYMENTS_MODE') ?? 'off';
  if (mode === 'live') return json({ error: 'not_integrated' }, 501);
  if (mode !== 'test') return json({ error: 'payments_disabled' }, 503);

  const url = Deno.env.get('SUPABASE_URL')!;
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: { user } } = await asUser.auth.getUser();
  if (!user) return json({ error: 'unauthenticated' }, 401);

  const body = await req.json().catch(() => null) as { kind?: string; product_id?: string; listing_id?: string } | null;
  if (!body?.kind || !body.product_id) return json({ error: 'bad_request' }, 400);
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  let type: 'plus' | 'business' | 'boost' | 'addon'; let amount: number; let listingId: string | null = null;
  if (body.kind === 'plan') {
    const { data } = await admin.from('plans').select('code, price_centavos, active').eq('code', body.product_id).single();
    if (!data?.active || data.code === 'free') return json({ error: 'unknown_product' }, 400);
    type = data.code as 'plus' | 'business'; amount = data.price_centavos;
  } else if (body.kind === 'boost') {
    const { data } = await admin.from('boost_products').select('id, price_centavos, active').eq('id', body.product_id).single();
    const { data: l } = await admin.from('listings').select('id, seller_id, status').eq('id', body.listing_id ?? '').single();
    if (!data?.active || !l || l.seller_id !== user.id || l.status !== 'available') return json({ error: 'unknown_product' }, 400);
    type = 'boost'; amount = data.price_centavos; listingId = l.id;
  } else if (body.kind === 'addon') {
    const { data } = await admin.from('addon_products').select('id, price_centavos, active').eq('id', body.product_id).single();
    if (!data?.active) return json({ error: 'unknown_product' }, 400);
    type = 'addon'; amount = data.price_centavos;
  } else return json({ error: 'bad_request' }, 400);

  const { data: pay, error } = await admin.from('payments').insert({
    user_id: user.id, type, product: body.product_id, amount_centavos: amount, provider: 'test', status: 'paid', is_test: true, listing_id: listingId,
  }).select('id').single();
  if (error || !pay) return json({ error: 'payment_insert_failed' }, 500);
  const { error: fe } = await admin.rpc('fulfil_payment', { p_payment: pay.id });
  if (fe) return json({ error: 'fulfil_failed' }, 500);
  return json({ ok: true, mode: 'test', payment_id: pay.id });
});
