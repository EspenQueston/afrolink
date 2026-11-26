import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3000';
  return {
    rules: {
      userAgent: '*',
      allow: ['/fr', '/en'],
      disallow: ['/api/', '/fr/account', '/en/account']
    },
    sitemap: `${baseUrl}/sitemap.xml`
  };
}
