import type { MetadataRoute } from 'next';

const BASE = process.env.NEXT_PUBLIC_SITE_URL || 'https://gusto-mo-app.vercel.app';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/search', '/plans', '/help', '/privacy', '/terms', '/legal', '/prohibited', '/community', '/moderation', '/disclaimer', '/cookies'].map((p) => ({ url: `${BASE}${p}` }));
}
