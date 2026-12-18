import type { CapacitorConfig } from '@capacitor/cli';

// The native shells load the deployed Next.js app (server.url) and add native value on top:
// push notifications, camera for listing photos, approximate location and system-browser Google sign-in.
// Set CAP_SERVER_URL to the production https URL before `npm run cap:sync` (see docs/PUBLICAR_ANDROID_IOS.md).
// appId is a PLACEHOLDER until the owner confirms it. It is permanent once uploaded to the stores.
const url = process.env.CAP_SERVER_URL;
if (url && !url.startsWith('https://')) throw new Error('CAP_SERVER_URL must start with https://');

const config: CapacitorConfig = {
  appId: 'com.gustomoph.app',
  appName: 'Gusto Mo',
  webDir: 'cap-www',
  backgroundColor: '#F2FAF7',
  ...(url ? { server: { url, errorPath: 'error.html', cleartext: false, allowNavigation: [new URL(url).host, '*.supabase.co'] } } : {}),
  android: { allowMixedContent: false },
  ios: { contentInset: 'always', limitsNavigationsToAppBoundDomains: false },
  plugins: {
    SplashScreen: { launchShowDuration: 1200, launchAutoHide: true, backgroundColor: '#00C2A8', showSpinner: false },
    PushNotifications: { presentationOptions: ['badge', 'sound', 'alert'] },
  },
};
export default config;
