import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.pexels.com',
        pathname: '/photos/**'
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**'
      },
      {
        protocol: 'https',
        hostname: 'assets.mixkit.co',
        pathname: '/videos/**'
      },
      {
        protocol: 'https',
        hostname: 'ydrdrbovovvhigbbxwqt.supabase.co',
        pathname: '/storage/v1/object/public/**'
      }
    ]
  },
  transpilePackages: [
    '@afrolink/config',
    '@afrolink/utils',
    '@afrolink/i18n',
    '@afrolink/schemas',
    '@afrolink/domain',
    '@afrolink/observability',
    '@afrolink/auth',
    '@afrolink/api-client',
    '@afrolink/database',
    '@afrolink/ui-web'
  ],
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload'
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(self)'
          }
        ]
      }
    ];
  }
};

export default nextConfig;
