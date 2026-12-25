import { NextResponse } from 'next/server';
import { OAUTH_REDIRECT } from '@/lib/native';

// Return page for Google sign-in started inside the installed app. The system browser lands here (an https address that is
// already allowed for the website's own Google sign-in) and this page hands the one-time code to the app through its deep link.
// Only the `code` (or the fact that there was an error) is passed on; nothing else from the URL is trusted.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get('code') ?? '';
  const code = /^[A-Za-z0-9._~-]{8,512}$/.test(raw) ? raw : '';
  const target = `${OAUTH_REDIRECT}${code ? `?code=${encodeURIComponent(code)}` : '?error=1'}`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Gusto Mo</title>
<style>body{font-family:system-ui,sans-serif;background:#F2FAF7;color:#12241F;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;text-align:center;padding:24px}a{display:inline-block;margin-top:18px;background:#008F7A;color:#fff;padding:14px 26px;border-radius:14px;text-decoration:none;font-weight:700}</style></head>
<body><div><h1 style="font-size:22px;margin:0 0 6px">Gusto Mo</h1><p style="margin:0">Abriendo la app… / Opening the app… / Binubuksan ang app…</p><a id="go" href="${target}">Gusto Mo</a></div>
<script>setTimeout(function(){location.replace(${JSON.stringify(target)})},150)</script></body></html>`;
  return new NextResponse(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}
