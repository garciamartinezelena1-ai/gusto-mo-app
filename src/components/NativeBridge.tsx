'use client';
import { useEffect } from 'react';
import { createClient, hasSupabase } from '@/lib/supabase/client';
import { isNative, nativePlatform } from '@/lib/native';

/**
 * Mounted once in the root layout. Does nothing in a normal browser.
 * Inside the Android/iOS shell it: (1) finishes Google sign-in when the system browser returns through the
 * ph.gustomo.app:// deep link, (2) registers for push notifications and stores the device token for the signed-in user,
 * (3) opens the screen a tapped notification points to, (4) styles the status bar.
 * NOT verified against a real Supabase project / real devices yet (see docs/PUBLICAR_ANDROID_IOS.md).
 */
export function NativeBridge() {
  useEffect(() => {
    if (!isNative() || !hasSupabase()) return;
    const supabase = createClient();
    const cleanups: Array<() => void> = [];
    let registered = false;

    (async () => {
      const [{ App }, { Browser }, { PushNotifications }, { StatusBar, Style }] = await Promise.all([
        import('@capacitor/app'), import('@capacitor/browser'), import('@capacitor/push-notifications'), import('@capacitor/status-bar'),
      ]);
      StatusBar.setStyle({ style: Style.Light }).catch(() => {});

      // (1) Google sign-in return
      const urlL = await App.addListener('appUrlOpen', async ({ url }) => {
        if (!url.startsWith('ph.gustomo.app://auth/callback')) return;
        const code = new URL(url.replace('ph.gustomo.app://', 'https://x/')).searchParams.get('code');
        await Browser.close().catch(() => {});
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (!error) { window.location.assign('/setup'); return; }
        }
        window.location.assign('/signin?error=1');
      });
      cleanups.push(() => urlL.remove());

      // (2) push registration, once there is a session
      const register = async (userId: string) => {
        if (registered) return;
        const perm = await PushNotifications.requestPermissions();
        if (perm.receive !== 'granted') return;
        registered = true;
        await PushNotifications.register();
        const regL = await PushNotifications.addListener('registration', async ({ value }) => {
          await supabase.from('push_tokens').upsert({ token: value, user_id: userId, platform: nativePlatform(), updated_at: new Date().toISOString() });
        });
        cleanups.push(() => regL.remove());
      };
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) register(session.user.id);
      const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { if (s?.user) register(s.user.id); });
      cleanups.push(() => sub.subscription.unsubscribe());

      // (3) tapped notification opens its screen (only same-app relative links)
      const tapL = await PushNotifications.addListener('pushNotificationActionPerformed', (n) => {
        const link = (n.notification.data as { link?: string } | undefined)?.link;
        if (link && link.startsWith('/') && !link.startsWith('//')) window.location.assign(link);
      });
      cleanups.push(() => tapL.remove());
    })();

    return () => cleanups.forEach((f) => f());
  }, []);
  return null;
}
