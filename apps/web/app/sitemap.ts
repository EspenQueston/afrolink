import type { MetadataRoute } from 'next';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { PUBLIC_LOCALES } from '@afrolink/i18n';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3000';
  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const listings = (await repos.catalog.searchListings({ limit: 50 }, 'fr')).items;
  const guides = (await repos.content.listPublishedGuides('fr')).items;

  const staticPaths = ['', '/app', '/download', '/request', '/guides', '/legal/privacy', '/legal/mentions', '/legal/terms', '/consent'];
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

  return [...staticRoutes, ...listingRoutes, ...guideRoutes];
}
