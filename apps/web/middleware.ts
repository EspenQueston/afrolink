import { NextResponse, type NextRequest } from 'next/server';
import { parseViewMode, PATH_HEADER, resolveViewMode, VIEW_COOKIE, VIEW_HEADER } from './lib/device';

const LOCALE_ROOT = /^\/(fr|en)\/?$/;
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/**
 * Mobile-first entry: phones opening /fr or /en land in the app experience (/fr/app);
 * desktops and tablets get the information website. ?view=site|app overrides and is
 * remembered in the afl_view cookie.
 */
export function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const queryView = parseViewMode(searchParams.get('view'));
  const view = resolveViewMode({
    userAgent: request.headers.get('user-agent'),
    cookieValue: request.cookies.get(VIEW_COOKIE)?.value,
    queryValue: queryView
  });

  const localeRoot = LOCALE_ROOT.exec(pathname);
  let response: NextResponse;
  if (localeRoot && view === 'app') {
    const target = request.nextUrl.clone();
    target.pathname = `/${localeRoot[1]}/app`;
    target.searchParams.delete('view');
    response = NextResponse.redirect(target, 307);
  } else {
    // Hand the decision to the layout (it cannot read ?view= itself).
    const forwarded = new Headers(request.headers);
    forwarded.set(VIEW_HEADER, view);
    forwarded.set(PATH_HEADER, pathname);
    response = NextResponse.next({ request: { headers: forwarded } });
  }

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
  // Pages only: skip API routes, Next internals and files with an extension.
  matcher: ['/((?!api|_next|.*\\..*).*)']
};
