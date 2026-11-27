import React from 'react';
import Link from 'next/link';
import './globals.css';

const ADMIN_NAV = [
  { href: '/dashboard', label: 'Tableau de bord KPI' },
  { href: '/listings', label: 'Catalogue & Traductions' },
  { href: '/requests', label: 'Demandes & Affectations' },
  { href: '/verifications', label: 'File KYB & Vérification' },
  { href: '/moderation', label: 'Modération & Avis' },
  { href: '/guides', label: 'Guides Éditoriaux SEO' },
  { href: '/audit', label: 'RBAC & Journal d’Audit' }
] as const;

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen antialiased">
        <div className="flex min-h-screen flex-col md:flex-row">
          <aside className="w-full border-b border-slate-800 bg-slate-950 p-5 text-slate-100 md:w-64 md:border-b-0 md:border-r">
            <div className="flex items-center justify-between md:block">
              <p className="text-lg font-extrabold tracking-tight text-emerald-400">
                AfroLink Back-Office
              </p>
              <span className="mt-1 inline-block rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                MFA AAL2 requis
              </span>
            </div>

            <nav aria-label="Navigation Back-Office" className="mt-6 flex flex-wrap gap-2 md:flex-col">
              {ADMIN_NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </aside>

          <main className="flex-1 p-6 md:p-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
