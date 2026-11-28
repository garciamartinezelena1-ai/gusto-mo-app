import type { CapacitorConfig } from '@capacitor/cli';

// Decision recorded in STATUS.md: the native shells load the deployed Next.js app (server.url) and add native
// plugins (push, camera, geolocation). Set CAP_SERVER_URL to the production https URL before `cap sync`.
// appId is a PLACEHOLDER: the owner must confirm the reverse-domain id before the first store upload (it is permanent).
const url = process.env.CAP_SERVER_URL;
const config: CapacitorConfig = {
  appId: 'ph.gustomo.app',
  appName: 'Gusto Mo',
  webDir: 'cap-www',
  ...(url ? { server: { url, cleartext: false, allowNavigation: [new URL(url).host, '*.supabase.co'] } } : {}),
  plugins: { PushNotifications: { presentationOptions: ['badge', 'sound', 'alert'] } },
};
export default config;
