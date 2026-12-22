import type { MetadataRoute } from 'next';

const BASE = process.env.NEXT_PUBLIC_SITE_URL || 'https://gustomoph.com';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/me', '/inbox', '/chat', '/notifications', '/sell', '/setup', '/auth'] }],
    sitemap: `${BASE}/sitemap.xml`,
  };
}
