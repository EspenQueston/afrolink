import { NextResponse, type NextRequest } from 'next/server';
import {
  parseCookieHeader,
  SESSION_COOKIE_NAME,
  verifySignedSessionCookie
} from '@afrolink/auth';

const ADMIN_SECURITY_HEADERS: Record<string, string> = {
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer'
};

function applySecurityHeaders(response: NextResponse): NextResponse {
  for (const [k, v] of Object.entries(ADMIN_SECURITY_HEADERS)) {
    response.headers.set(k, v);
  }
  return response;
}

const PUBLIC_ADMIN_PATHS = new Set([
  '/auth/sign-in',
  '/auth/mfa',
  '/api/admin/auth/session',
  '/api/admin/auth/mfa',
  '/api/admin/auth/mfa/enroll'
]);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith('/_next') ||
    pathname === '/favicon.ico' ||
    PUBLIC_ADMIN_PATHS.has(pathname)
  ) {
    return applySecurityHeaders(NextResponse.next());
  }

  const cookies = parseCookieHeader(request.headers.get('cookie'));
  const rawToken = cookies[SESSION_COOKIE_NAME];
  const actor = await verifySignedSessionCookie(rawToken);
  const isApi = pathname.startsWith('/api/admin');

  if (!actor) {
    if (isApi) {
      return applySecurityHeaders(
        NextResponse.json(
          { error: 'UNAUTHORIZED', code: 'UNAUTHORIZED', message: 'Staff session required.' },
          { status: 401 }
        )
      );
    }
    return applySecurityHeaders(
      NextResponse.redirect(new URL('/auth/sign-in', request.url), 307)
    );
  }

  if (actor.isBlocked || actor.staffRoles.length === 0) {
    if (isApi) {
      return applySecurityHeaders(
        NextResponse.json(
          { error: 'FORBIDDEN', code: 'FORBIDDEN', message: 'Staff role required.' },
          { status: 403 }
        )
      );
    }
    return applySecurityHeaders(
      NextResponse.redirect(new URL('/auth/sign-in', request.url), 307)
    );
  }

  if (actor.aal !== 'aal2') {
    if (isApi) {
      return applySecurityHeaders(
        NextResponse.json(
          { error: 'MFA_REQUIRED', code: 'MFA_REQUIRED', message: 'MFA aal2 verification required.' },
          { status: 403 }
        )
      );
    }
    return applySecurityHeaders(
      NextResponse.redirect(new URL('/auth/mfa', request.url), 307)
    );
  }

  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)']
};
