import { NextResponse, type NextRequest } from 'next/server';
import {
  parseCookieHeader,
  SESSION_COOKIE_NAME,
  verifySignedSessionCookie
} from '@afrolink/auth';
import {
  ADMIN_RATE_LIMIT_RULES,
  buildContentSecurityPolicy,
  checkRateLimit,
  clientIpFromHeaders,
  createNonce,
  createRateLimitStoreFromEnv,
  findRateLimitRule,
  rateLimitHeaders,
  sentryOriginFromDsn
} from '@afrolink/config/security';

const IS_DEV = process.env.NODE_ENV !== 'production';
const rateLimitStore = createRateLimitStoreFromEnv(process.env);

const ADMIN_SECURITY_HEADERS: Record<string, string> = {
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer'
};

const PUBLIC_ADMIN_PATHS = new Set([
  '/auth/sign-in',
  '/auth/mfa',
  '/api/admin/auth/session',
  '/api/admin/auth/mfa',
  '/api/admin/auth/mfa/enroll',
  '/api/admin/auth/device-unlock',
  '/api/admin/team/invitations/accept'
]);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const nonce = createNonce();
  const csp = buildContentSecurityPolicy({
    nonce,
    isDev: IS_DEV,
    connectSrc: sentryOriginFromDsn(process.env.NEXT_PUBLIC_SENTRY_DSN),
    imgSrc: [
      'https://images.pexels.com',
      'https://images.unsplash.com',
      'https://assets.mixkit.co',
      'https://ydrdrbovovvhigbbxwqt.supabase.co'
    ],
    mediaSrc: ['https://assets.mixkit.co', 'https://videos.pexels.com']
  });

  const secure = (response: NextResponse): NextResponse => {
    for (const [k, v] of Object.entries(ADMIN_SECURITY_HEADERS)) response.headers.set(k, v);
    response.headers.set('Content-Security-Policy', csp);
    return response;
  };
  // Forwards the nonce and CSP to the page render so Next.js tags its own scripts.
  const pass = (): NextResponse => {
    const forwarded = new Headers(request.headers);
    forwarded.set('x-nonce', nonce);
    forwarded.set('Content-Security-Policy', csp);
    return secure(NextResponse.next({ request: { headers: forwarded } }));
  };
  const deny = (status: number, code: string, message: string) =>
    secure(NextResponse.json({ error: code, code, message }, { status }));

  // Explicit CSRF Origin check on state-changing Admin API mutations
  const method = request.method.toUpperCase();
  if (
    pathname.startsWith('/api/admin') &&
    (method === 'POST' || method === 'PATCH' || method === 'PUT' || method === 'DELETE')
  ) {
    const origin = request.headers.get('origin');
    const host = request.headers.get('host');
    if (origin && host) {
      let validOrigin = false;
      try {
        validOrigin = new URL(origin).host === host;
      } catch {
        validOrigin = false;
      }
      if (!validOrigin) {
        return deny(403, 'CSRF_ORIGIN_DENIED', 'Cross-site request origin rejected.');
      }
    }
  }

  const rule = findRateLimitRule(ADMIN_RATE_LIMIT_RULES, request.method, pathname);
  const skipDevRateLimit = IS_DEV && process.env.AFROLINK_RATE_LIMIT !== 'on';
  if (rule && !skipDevRateLimit) {
    const result = await checkRateLimit(rateLimitStore, rule, clientIpFromHeaders(request.headers));
    if (!result.allowed) {
      return secure(
        NextResponse.json(
          { error: 'RATE_LIMITED', code: 'RATE_LIMITED', message: 'Too many requests. Try again later.' },
          { status: 429, headers: rateLimitHeaders(result) }
        )
      );
    }
  }

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/brand/') ||
    pathname === '/favicon.ico' ||
    pathname === '/icon.png' ||
    /\.(png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(pathname) ||
    pathname.startsWith('/invite/') ||
    PUBLIC_ADMIN_PATHS.has(pathname)
  ) {
    return pass();
  }

  const cookies = parseCookieHeader(request.headers.get('cookie'));
  const actor = await verifySignedSessionCookie(cookies[SESSION_COOKIE_NAME]);
  const isApi = pathname.startsWith('/api/admin');
  const redirect = (to: string) => secure(NextResponse.redirect(new URL(to, request.url), 307));

  if (!actor || actor.recoveryOnly) {
    return isApi ? deny(401, 'UNAUTHORIZED', 'Staff session required.') : redirect('/auth/sign-in');
  }
  if (actor.isBlocked || actor.staffRoles.length === 0) {
    return isApi ? deny(403, 'FORBIDDEN', 'Staff role required.') : redirect('/auth/sign-in');
  }
  if (actor.aal !== 'aal2') {
    return isApi ? deny(403, 'MFA_REQUIRED', 'MFA aal2 verification required.') : redirect('/auth/mfa');
  }
  return pass();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)']
};
