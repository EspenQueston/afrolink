import type { MetadataRoute } from 'next';
import { queryPilotCatalog } from '@afrolink/database';
import { PUBLIC_LOCALES } from '@afrolink/i18n';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3000';
  const listings = queryPilotCatalog({ limit: 50 }, 'fr');

  const staticRoutes = PUBLIC_LOCALES.flatMap((locale) => [
    {
      url: `${baseUrl}/${locale}`,
      lastModified: new Date(),
      alternates: {
        languages: {
          fr: `${baseUrl}/fr`,
          en: `${baseUrl}/en`
        }
      }
    },
    {
      url: `${baseUrl}/${locale}/request`,
      lastModified: new Date()
    }
  ]);

  const listingRoutes = PUBLIC_LOCALES.flatMap((locale) =>
    listings.map((item) => ({
      url: `${baseUrl}/${locale}/places/${item.slug}`,
      lastModified: item.lastCheckedAt ? new Date(item.lastCheckedAt) : new Date(),
      alternates: {
        languages: {
          fr: `${baseUrl}/fr/places/${item.slug}`,
          en: `${baseUrl}/en/places/${item.slug}`
        }
      }
    }))
  );

  return [...staticRoutes, ...listingRoutes];
}
