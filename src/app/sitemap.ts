import type { MetadataRoute } from 'next';

const BASE = process.env.NEXT_PUBLIC_SITE_URL || 'https://gusto-mo-app.vercel.app';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/search', '/plans', '/help', '/privacy', '/terms'].map((p) => ({ url: `${BASE}${p}` }));
}
