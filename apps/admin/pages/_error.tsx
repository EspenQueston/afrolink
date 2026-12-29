import React from 'react';

interface ErrorProps {
  statusCode?: number;
}

function AdminErrorPage({ statusCode }: ErrorProps) {
  return (
    <main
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
      <div style={{ maxWidth: 420, textAlign: 'center' }}>
        <p style={{ color: '#F59E0B', fontWeight: 900, letterSpacing: '0.14em', fontSize: 12 }}>
          {statusCode ?? 500} · AFROLINK ADMIN
        </p>
        <h1 style={{ fontSize: 24, fontWeight: 900, margin: '8px 0 16px' }}>
          {statusCode === 404 ? 'Page not found' : 'Something went wrong'}
        </h1>
        <a
          href="/dashboard"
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
          Back to Dashboard
        </a>
      </div>
    </main>
  );
}

export default AdminErrorPage;
