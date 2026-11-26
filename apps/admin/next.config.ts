import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: [
    '@afrolink/config',
    '@afrolink/utils',
    '@afrolink/i18n',
    '@afrolink/schemas',
    '@afrolink/domain',
    '@afrolink/observability',
    '@afrolink/auth',
    '@afrolink/database',
    '@afrolink/ui-web'
  ],
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'no-referrer' }
        ]
      }
    ];
  }
};

export default nextConfig;
