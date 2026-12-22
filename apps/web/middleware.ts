import { NextResponse, type NextRequest } from 'next/server';
import {
  buildContentSecurityPolicy,
  checkRateLimit,
  clientIpFromHeaders,
  createNonce,
  createRateLimitStoreFromEnv,
  findRateLimitRule,
  rateLimitHeaders,
  sentryOriginFromDsn,
  WEB_RATE_LIMIT_RULES
} from '@afrolink/config/security';
import { parseViewMode, PATH_HEADER, resolveViewMode, VIEW_COOKIE, VIEW_HEADER } from './lib/device';

const LOCALE_ROOT = /^\/(fr|en)\/?$/;
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;
const IS_DEV = process.env.NODE_ENV !== 'production';
const rateLimitStore = createRateLimitStoreFromEnv(process.env);

const IMG_HOSTS = [
  'https://images.pexels.com',
  'https://images.unsplash.com',
  'https://assets.mixkit.co',
  'https://ydrdrbovovvhigbbxwqt.supabase.co'
];
const MEDIA_HOSTS = ['https://assets.mixkit.co', 'https://videos.pexels.com'];

const DEV_EXPO_ORIGINS = new Set(['http://localhost:8081', 'http://127.0.0.1:8081']);

function applyDevCorsHeaders(request: NextRequest, response: NextResponse): NextResponse {
  if (!IS_DEV) return response;
  const origin = request.headers.get('origin');
  if (!origin || !DEV_EXPO_ORIGINS.has(origin)) return response;
  response.headers.set('Access-Control-Allow-Origin', origin);
  response.headers.set('Access-Control-Allow-Credentials', 'true');
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
  response.headers.set(
    'Access-Control-Allow-Headers',
    'Content-Type, Accept, Idempotency-Key, X-AfroLink-Client, X-Refresh-Token'
  );
  response.headers.set('Vary', 'Origin');
  return response;
}

function isAllowedMutationOrigin(request: NextRequest): boolean {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const origin = request.headers.get('origin');
  // Non-browser / native mobile clients omit Origin
  if (!origin) return true;
  if (IS_DEV && DEV_EXPO_ORIGINS.has(origin)) return true;
  const host = request.headers.get('host');
  if (!host) return true;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

async function handleApi(request: NextRequest): Promise<NextResponse> {
  if (IS_DEV && request.method === 'OPTIONS') {
    return applyDevCorsHeaders(request, new NextResponse(null, { status: 204 }));
  }
  if (!isAllowedMutationOrigin(request)) {
    return NextResponse.json(
      { error: 'CSRF_ORIGIN_DENIED', code: 'CSRF_ORIGIN_DENIED', message: 'Cross-site request origin rejected.' },
      { status: 403 }
    );
  }
  const rule = findRateLimitRule(WEB_RATE_LIMIT_RULES, request.method, request.nextUrl.pathname);
  if (!rule) return applyDevCorsHeaders(request, NextResponse.next());
  const result = await checkRateLimit(rateLimitStore, rule, clientIpFromHeaders(request.headers));
  const headers = rateLimitHeaders(result);
  if (!result.allowed) {
    return applyDevCorsHeaders(
      request,
      NextResponse.json(
        { error: 'RATE_LIMITED', code: 'RATE_LIMITED', message: 'Too many requests. Try again later.' },
        { status: 429, headers }
      )
    );
  }
  const response = NextResponse.next();
  for (const [k, v] of Object.entries(headers)) response.headers.set(k, v);
  return applyDevCorsHeaders(request, response);
}

/**
 * Pages: per-request CSP nonce, then the mobile-first entry (phones opening /fr or /en
 * land in the app experience, desktops get the information website; ?view=site|app
 * overrides and is remembered in the afl_view cookie).
 * API routes: per-IP, per-route rate limiting.
 */
export async function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  if (pathname.startsWith('/api/')) return handleApi(request);

  const nonce = createNonce();
  const csp = buildContentSecurityPolicy({
    nonce,
    isDev: IS_DEV,
    connectSrc: sentryOriginFromDsn(process.env.NEXT_PUBLIC_SENTRY_DSN),
    imgSrc: IMG_HOSTS,
    mediaSrc: MEDIA_HOSTS
  });

  const queryView = parseViewMode(searchParams.get('view'));
  const view = resolveViewMode({
    userAgent: request.headers.get('user-agent'),
    cookieValue: request.cookies.get(VIEW_COOKIE)?.value,
    queryValue: queryView
  });

  const localeRoot = LOCALE_ROOT.exec(pathname);
  let response: NextResponse;
  // Unified desktop & mobile web: only redirect /fr -> /fr/app when explicitly requested via ?view=app.
  if (localeRoot && queryView === 'app') {
    const target = request.nextUrl.clone();
    target.pathname = `/${localeRoot[1]}/app`;
    target.searchParams.delete('view');
    response = NextResponse.redirect(target, 307);
  } else {
    // Hand the pathname and per-request CSP nonce to the layout.
    const forwarded = new Headers(request.headers);
    forwarded.set(VIEW_HEADER, view);
    forwarded.set(PATH_HEADER, pathname);
    forwarded.set('x-nonce', nonce);
    forwarded.set('Content-Security-Policy', csp);
    response = NextResponse.next({ request: { headers: forwarded } });
  }
  response.headers.set('Content-Security-Policy', csp);

  if (queryView) {
    response.cookies.set(VIEW_COOKIE, queryView, {
      path: '/',
      maxAge: ONE_YEAR_SECONDS,
      sameSite: 'lax'
    });
  }
  return response;
}

export const config = {
  // Pages and API routes; skip Next internals and files with an extension.
  matcher: ['/((?!_next/static|_next/image|.*\\..*).*)', '/api/:path*']
};
