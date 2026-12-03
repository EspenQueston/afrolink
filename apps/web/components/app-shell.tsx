import React from 'react';
import type { PublicLocale } from '@afrolink/i18n';
import type { ShellViewer } from '@/components/site-header';
import { SiteShell } from '@/components/site-shell';

/**
 * Kept for backwards compatibility: delegates to the unified responsive SiteShell
 * so mobile and desktop web render the exact same AfroLink design and auth controls.
 */
export function AppShell({
  locale,
  children,
  viewer = null,
  adminUrl
}: {
  locale: PublicLocale;
  children: React.ReactNode;
  viewer?: ShellViewer | null;
  adminUrl?: string;
}) {
  return (
    <SiteShell locale={locale} viewer={viewer} adminUrl={adminUrl}>
      {children}
    </SiteShell>
  );
}
