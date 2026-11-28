import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Gusto Mo', short_name: 'Gusto Mo', start_url: '/', display: 'standalone', orientation: 'portrait',
    background_color: '#F2FAF7', theme_color: '#00C2A8',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  };
}
