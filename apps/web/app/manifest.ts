import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'AfroLink — Guangzhou & Foshan',
    short_name: 'AfroLink',
    description:
      'Découverte locale vérifiée, marchés, transitaires et demandes qualifiées à Guangzhou et Foshan.',
    // Installed web app opens the app experience, not the information site.
    start_url: '/fr/app',
    scope: '/',
    id: '/fr/app',
    display: 'standalone',
    background_color: '#F8FAFC',
    theme_color: '#0F4C3A',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png'
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png'
      }
    ]
  };
}
