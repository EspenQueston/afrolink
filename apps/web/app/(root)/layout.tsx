import React from 'react';
import '../globals.css';

// Rendered per request so Next.js can apply the CSP nonce to its scripts.
export const dynamic = 'force-dynamic';

export default function RootRedirectLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
