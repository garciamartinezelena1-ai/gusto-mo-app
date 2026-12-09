// POST /functions/v1/send-push — called by a Supabase Database Webhook on INSERT into public.notifications.
// Sends the notification to the user's registered devices through Firebase Cloud Messaging (HTTP v1; also reaches iOS
// once an APNs key is uploaded in Firebase). UNTESTED against a real project: needs your Firebase service account.
// Secrets: FCM_SERVICE_ACCOUNT (the service-account JSON, as one string) and PUSH_WEBHOOK_SECRET (any long random text;
// put the same text in the webhook's "x-webhook-secret" header). Never put either in the app code.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { asLocale, buildMessage, isDeadToken } from '../_shared/push.ts';

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
const b64url = (b: ArrayBuffer | string) => btoa(typeof b === 'string' ? b : String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function accessToken(sa: { client_email: string; private_key: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const pem = sa.private_key.replace(/-----[A-Z ]+-----|\s/g, '');
  const key = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${claim}`));
  const res = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${b64url(sig)}` }) });
  if (!res.ok) throw new Error('oauth_failed');
  return (await res.json()).access_token;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const secret = Deno.env.get('PUSH_WEBHOOK_SECRET');
  if (!secret || req.headers.get('x-webhook-secret') !== secret) return json({ error: 'forbidden' }, 403);
  const saRaw = Deno.env.get('FCM_SERVICE_ACCOUNT');
  if (!saRaw) return json({ error: 'push_not_configured' }, 503);

  const payload = await req.json().catch(() => null);
  const n = payload?.type === 'INSERT' ? payload.record : null;
  if (!n?.user_id || !n?.type) return json({ ok: true, skipped: true });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const [{ data: tokens }, { data: prof }] = await Promise.all([
    db.from('push_tokens').select('token').eq('user_id', n.user_id),
    db.from('profiles').select('locale').eq('id', n.user_id).maybeSingle(),
  ]);
  if (!tokens?.length) return json({ ok: true, sent: 0 });

  const sa = JSON.parse(saRaw);
  const bearer = await accessToken(sa);
  const locale = asLocale(prof?.locale);
  let sent = 0;
  for (const { token } of tokens) {
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
      method: 'POST', headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' }, body: JSON.stringify(buildMessage(token, n, locale)) });
    if (res.ok) sent++;
    else if (isDeadToken(res.status, await res.text())) await db.from('push_tokens').delete().eq('token', token);
  }
  return json({ ok: true, sent });
});
