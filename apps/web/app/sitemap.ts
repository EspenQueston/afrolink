import type { MetadataRoute } from 'next';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { PUBLIC_LOCALES } from '@afrolink/i18n';
import { SEO_CATEGORY_KEYS } from '@/lib/seo-directory';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3100';
  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const listings = (await repos.catalog.searchListings({ limit: 50 }, 'fr')).items;
  const guides = (await repos.content.listPublishedGuides('fr')).items;

  const staticPaths = [
    '',
    '/app',
    '/about',
    '/guangzhou',
    '/foshan',
    '/download',
    '/request',
    '/partner',
    '/guides',
    '/legal/privacy',
    '/legal/mentions',
    '/legal/terms',
    '/consent'
  ];
  const staticRoutes = PUBLIC_LOCALES.flatMap((locale) =>
    staticPaths.map((suffix) => ({
      url: `${baseUrl}/${locale}${suffix}`,
      lastModified: new Date(),
      alternates: {
        languages: {
          fr: `${baseUrl}/fr${suffix}`,
          en: `${baseUrl}/en${suffix}`
        }
      }
    }))
  );

  const categoryRoutes = PUBLIC_LOCALES.flatMap((locale) =>
    SEO_CATEGORY_KEYS.map((slug) => ({
      url: `${baseUrl}/${locale}/categories/${slug}`,
      lastModified: new Date(),
      alternates: {
        languages: {
          fr: `${baseUrl}/fr/categories/${slug}`,
          en: `${baseUrl}/en/categories/${slug}`
        }
      }
    }))
  );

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

  const guideRoutes = PUBLIC_LOCALES.flatMap((locale) =>
    guides.map((guide) => ({
      url: `${baseUrl}/${locale}/guides/${guide.slug}`,
      lastModified: guide.lastCheckedAt ? new Date(guide.lastCheckedAt) : new Date(),
      alternates: {
        languages: {
          fr: `${baseUrl}/fr/guides/${guide.slug}`,
          en: `${baseUrl}/en/guides/${guide.slug}`
        }
      }
    }))
  );

  return [...staticRoutes, ...categoryRoutes, ...listingRoutes, ...guideRoutes];
}
