'use client';
import { useEffect } from 'react';
import { createClient, hasSupabase } from '@/lib/supabase/client';
import { isNative, nativePlatform } from '@/lib/native';

/**
 * Mounted once in the root layout. Does nothing in a normal browser.
 * Inside the Android/iOS shell it: (1) finishes Google sign-in when the system browser returns through the
 * com.gustomoph.app:// deep link, (2) registers for push notifications and stores the device token for the signed-in user,
 * (3) opens the screen a tapped notification points to, (4) styles the status bar.
 * NOT verified against a real Supabase project / real devices yet (see docs/PUBLICAR_ANDROID_IOS.md).
 */
export function NativeBridge() {
  // The 3-page intro is only for the installed apps (on the web it is skipped; it stays in Profile → "Ver introducción").
  useEffect(() => {
    // The installed app lives under /app (its own design); the website keeps its own intro at /welcome.
    const p = window.location.pathname;
    // Older installed versions (1.0/1.1) open the website: send the main screens to their app version so everyone sees the app design.
    if (isNative() && (p === '/' || /^\/(search|map|inbox|notifications|me|sell|signin|setup|welcome|listing\/[^/]+|shop\/[^/]+|u\/[^/]+|chat\/[^/]+)\/?$/.test(p))) {
      window.location.replace(`/app${p === '/' ? '' : p}${window.location.search}`);
      return;
    }
    if (isNative() && !document.cookie.includes('gm_intro=')) {
      if (p === '/app') window.location.replace('/app/welcome');
    }
  }, []);
  useEffect(() => {
    if (!isNative() || !hasSupabase()) return;
    const supabase = createClient();
    const cleanups: Array<() => void> = [];
    let granted = false;

    (async () => {
      const [{ App }, { Browser }, { PushNotifications }, { StatusBar, Style }] = await Promise.all([
        import('@capacitor/app'), import('@capacitor/browser'), import('@capacitor/push-notifications'), import('@capacitor/status-bar'),
      ]);
      StatusBar.setStyle({ style: Style.Light }).catch(() => {});

      // (1) Google sign-in return
      const urlL = await App.addListener('appUrlOpen', async ({ url }) => {
        if (!url.startsWith('com.gustomoph.app://auth/callback')) return;
        const code = new URL(url.replace('com.gustomoph.app://', 'https://x/')).searchParams.get('code');
        await Browser.close().catch(() => {});
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (!error) { window.location.assign(window.location.pathname.startsWith('/app') ? '/app/setup' : '/setup'); return; }
        }
        window.location.assign(window.location.pathname.startsWith('/app') ? '/app/signin?error=1' : '/signin?error=1');
      });
      cleanups.push(() => urlL.remove());

      // (2) push registration, once there is a session
      // Runs at every sign-in: the device token is (re)claimed for whoever is signed in now.
      // Push needs Firebase (google-services.json inside the app). Without it, PushNotifications.register() crashes the Android app,
      // so it only runs in builds from version 4 on, which ship with Firebase; older installs keep push off and never crash.
      const pushBuild = nativePlatform() === 'android' && Number((await App.getInfo().catch(() => ({ build: '0' }))).build) >= 4;
      const register = async () => {
        if (!pushBuild) return;
        if (!granted) {
          const perm = await PushNotifications.requestPermissions();
          if (perm.receive !== 'granted') return;
          granted = true;
          const regL = await PushNotifications.addListener('registration', async ({ value }) => {
            try { localStorage.setItem('gm_push_token', value); } catch { /* private mode: sign-out cleanup is then best effort */ }
            await supabase.rpc('claim_push_token', { p_token: value, p_platform: nativePlatform() }); // a device belongs to whoever is signed in on it
          });
          cleanups.push(() => regL.remove());
        }
        await PushNotifications.register();
      };
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) register();
      const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { if (s?.user) register(); });
      cleanups.push(() => sub.subscription.unsubscribe());

      // (3) tapped notification opens its screen (only same-app relative links)
      const tapL = await PushNotifications.addListener('pushNotificationActionPerformed', (n) => {
        const link = (n.notification.data as { link?: string } | undefined)?.link;
        if (link && link.startsWith('/') && !link.startsWith('//')) window.location.assign(window.location.pathname.startsWith('/app') && /^\/(chat|listing|u|inbox|notifications|me)(\/|$)/.test(link) ? `/app${link}` : link);
      });
      cleanups.push(() => tapL.remove());
    })();

    return () => cleanups.forEach((f) => f());
  }, []);
  return null;
}
