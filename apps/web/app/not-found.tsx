import Link from 'next/link';

export default function RootNotFound() {
  return (
    <html lang="fr">
      <body
        style={{
          margin: 0,
          fontFamily: 'system-ui, -apple-system, sans-serif',
          background: '#0B1F17',
          color: '#F3F5EE',
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px'
        }}
      >
        <main style={{ maxWidth: 420, textAlign: 'center' }}>
          <p style={{ color: '#F59E0B', fontWeight: 900, letterSpacing: '0.14em', fontSize: 12 }}>
            404 · AFROLINK
          </p>
          <h1 style={{ fontSize: 28, fontWeight: 900, margin: '8px 0 12px' }}>
            Page introuvable
          </h1>
          <Link
            href="/fr"
            style={{
              display: 'inline-block',
              background: '#064E3B',
              color: '#FFFFFF',
              padding: '12px 22px',
              borderRadius: 12,
              fontWeight: 800,
              fontSize: 14,
              textDecoration: 'none'
            }}
          >
            Retour à AfroLink
          </Link>
        </main>
      </body>
    </html>
  );
}
