import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/safe-next';

// Email links (confirm sign-up, magic link, reset password) that work in ANY browser or app:
// they carry a token_hash instead of a PKCE code, so they do not need the cookie of the browser that requested them.
// Supabase email templates must link to: {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup&next=/sell
//
// GET only shows a button; the one-time token is consumed on POST. Mail scanners and link previews
// open links automatically (GET) and would otherwise burn the token before the person clicks it.
const TYPES: EmailOtpType[] = ['signup', 'magiclink', 'recovery', 'email_change', 'email', 'invite'];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get('token_hash') ?? '';
  const type = searchParams.get('type') ?? '';
  const next = safeNext(searchParams.get('next'));
  if (!tokenHash || !TYPES.includes(type as EmailOtpType)) return NextResponse.redirect(new URL('/signin?error=1', request.url));
  const lang = (request.headers.get('accept-language') ?? '').toLowerCase();
  const es = lang.startsWith('es');
  const tl = lang.startsWith('tl') || lang.startsWith('fil');
  const txt = tl
    ? { h: 'Magpatuloy', p: 'Pindutin ang button para magpatuloy sa Gusto Mo.', b: 'Magpatuloy' }
    : es
      ? { h: 'Continuar', p: 'Pulsa el botón para continuar en Gusto Mo.', b: 'Continuar' }
      : { h: 'Continue', p: 'Tap the button to continue to Gusto Mo.', b: 'Continue' };
  const html = `<!doctype html><html lang="${es ? 'es' : tl ? 'tl' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Gusto Mo</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F2FAF7;font-family:system-ui,sans-serif;color:#12241F}main{max-width:340px;padding:24px;text-align:center}h1{font-size:22px}button{width:100%;padding:14px;border:0;border-radius:12px;background:#00C2A8;color:#12241F;font-weight:700;font-size:16px}</style></head>
<body><main><h1>${txt.h}</h1><p>${txt.p}</p><form method="post"><input type="hidden" name="token_hash" value="${esc(tokenHash)}"><input type="hidden" name="type" value="${esc(type)}"><input type="hidden" name="next" value="${esc(next)}"><button type="submit">${txt.b}</button></form></main></body></html>`;
  return new NextResponse(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

export async function POST(request: Request) {
  const { origin } = new URL(request.url);
  const form = await request.formData();
  const tokenHash = String(form.get('token_hash') ?? '');
  const type = String(form.get('type') ?? '') as EmailOtpType;
  const next = safeNext(String(form.get('next') ?? ''));
  if (tokenHash && TYPES.includes(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(`${origin}/setup?next=${encodeURIComponent(next)}`, 303);
  }
  return NextResponse.redirect(`${origin}/signin?error=1`, 303);
}
