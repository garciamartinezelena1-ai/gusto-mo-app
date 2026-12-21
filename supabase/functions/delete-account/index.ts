// POST /functions/v1/delete-account  (Authorization: Bearer <user JWT>)
// Store requirement (Google Play + App Store): users must be able to delete their account from inside the app.
// The caller's identity comes from the JWT, never from the request body. Removes the user's stored files, then the
// auth user; profile, listings, favourites, messages... go with it through ON DELETE CASCADE.
// KNOWN LIMIT: payments / orders / reports keep a foreign key without cascade, so deleting a user that has financial
// records returns 409. Decide the retention/anonymisation policy with your lawyer before enabling payments.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json', ...cors } });
const BUCKETS = ['listing-photos', 'avatars', 'shop-media'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: { user } } = await asUser.auth.getUser();
  if (!user) return json({ error: 'unauthenticated' }, 401);

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  for (const bucket of BUCKETS) {
    // files live under {user.id}/... (two levels at most: {uid}/{listing}/n.jpg)
    const { data: top } = await admin.storage.from(bucket).list(user.id, { limit: 1000 });
    const paths: string[] = [];
    for (const entry of top ?? []) {
      if (entry.id) paths.push(`${user.id}/${entry.name}`);
      else {
        const { data: inner } = await admin.storage.from(bucket).list(`${user.id}/${entry.name}`, { limit: 1000 });
        for (const f of inner ?? []) paths.push(`${user.id}/${entry.name}/${f.name}`);
      }
    }
    if (paths.length) await admin.storage.from(bucket).remove(paths);
  }
  // chat photos live under {conversationId}/{userId}/..., so find them through the user's messages
  const { data: pics } = await admin.from('messages').select('image_path').eq('sender_id', user.id).not('image_path', 'is', null);
  const chatPaths = (pics ?? []).map((m: { image_path: string }) => m.image_path).filter(Boolean);
  if (chatPaths.length) await admin.storage.from('chat-photos').remove(chatPaths);
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return json({ error: 'has_financial_records_or_failed' }, 409);
  return json({ ok: true });
});
