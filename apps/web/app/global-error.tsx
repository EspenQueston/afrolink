'use client';

export default function GlobalError({
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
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
            AFROLINK
          </p>
          <h1 style={{ fontSize: 24, fontWeight: 900, margin: '8px 0 16px' }}>
            Une erreur inattendue est survenue
          </h1>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              background: '#F59E0B',
              color: '#0B1F17',
              border: 'none',
              padding: '12px 22px',
              borderRadius: 12,
              fontWeight: 800,
              fontSize: 14,
              cursor: 'pointer'
            }}
          >
            Réessayer
          </button>
        </main>
      </body>
    </html>
  );
}
