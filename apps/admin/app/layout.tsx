import React from 'react';
import { cookies, headers } from 'next/headers';
import { parseThemePreference, THEME_COOKIE_NAME, THEME_INIT_SCRIPT } from '@afrolink/config';
import { AdminShell } from '@/components/admin-shell';
import './globals.css';

// Rendered per request so Next.js can apply the CSP nonce to its scripts.
export const dynamic = 'force-dynamic';

export default async function AdminRootLayout({ children }: { children: React.ReactNode }) {
  const [headerStore, cookieStore] = await Promise.all([headers(), cookies()]);
  const themePref = parseThemePreference(cookieStore.get(THEME_COOKIE_NAME)?.value);
  const nonce = headerStore.get('x-nonce') ?? undefined;
  const webUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3100';

  return (
    <html
      lang="fr"
      className={themePref === 'dark' ? 'dark' : undefined}
      data-theme={themePref === 'dark' ? 'dark' : themePref === 'light' ? 'light' : undefined}
      data-theme-pref={themePref}
      suppressHydrationWarning
    >
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[#F3F5EE] text-[#0B1F17] antialiased dark:bg-[#07140F] dark:text-[#F3F6F1]">
        <AdminShell themePref={themePref} webUrl={webUrl}>
          {children}
        </AdminShell>
      </body>
    </html>
  );
}
