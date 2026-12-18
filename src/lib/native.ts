import { Capacitor } from '@capacitor/core';

/** True inside the Android/iOS shell, false in a normal browser. Every native feature falls back to a web equivalent. */
export const isNative = () => typeof window !== 'undefined' && Capacitor.isNativePlatform();
export const nativePlatform = () => Capacitor.getPlatform() as 'android' | 'ios' | 'web';

/** Deep-link used to come back from the system browser after Google sign-in. Must match Info.plist / AndroidManifest. */
export const OAUTH_REDIRECT = 'com.gustomoph.app://auth/callback';

async function toFile(webPath: string, name: string): Promise<File> {
  const blob = await (await fetch(webPath)).blob();
  return new File([blob], name, { type: blob.type || 'image/jpeg' });
}

/** Native camera. Returns a File that goes through the same EXIF-stripping re-encode as web uploads. */
export async function takePhoto(): Promise<File | null> {
  const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera');
  try {
    const p = await Camera.getPhoto({ quality: 85, resultType: CameraResultType.Uri, source: CameraSource.Camera, correctOrientation: true });
    return p.webPath ? await toFile(p.webPath, `camera-${Date.now()}.jpg`) : null;
  } catch { return null; /* user cancelled or denied */ }
}

/** Native gallery picker (several photos at once). Needs no storage permission on modern Android/iOS. */
export async function pickPhotos(limit: number): Promise<File[]> {
  const { Camera } = await import('@capacitor/camera');
  try {
    const r = await Camera.pickImages({ quality: 85, limit });
    return await Promise.all(r.photos.map((p, i) => toFile(p.webPath, `gallery-${Date.now()}-${i}.jpg`)));
  } catch { return []; }
}

/** Approximate position (coarse). The caller reduces it to the nearest town on the device; coordinates are never stored. */
export async function getApproxPosition(): Promise<{ lat: number; lng: number }> {
  if (isNative()) {
    const { Geolocation } = await import('@capacitor/geolocation');
    const perm = await Geolocation.requestPermissions({ permissions: ['coarseLocation'] });
    if (perm.coarseLocation === 'denied') throw new Error('denied');
    const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
    return { lat: pos.coords.latitude, lng: pos.coords.longitude };
  }
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('unsupported'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }), reject,
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  });
}
