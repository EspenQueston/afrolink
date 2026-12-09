/**
 * Mobile-first routing (product decision 2026-11-28):
 * - phones get the app experience (PWA shell, bottom tabs, "get the app" prompts);
 * - desktops and tablets get the information website that promotes the app.
 * A visitor can override the choice with ?view=site or ?view=app (remembered in a cookie).
 */
export type ViewMode = 'app' | 'site';

export const VIEW_COOKIE = 'afl_view';
/** Request header set by middleware.ts with the resolved view for the current request. */
export const VIEW_HEADER = 'x-afl-view';
/** Request header set by middleware.ts with the pathname (layouts cannot read it otherwise). */
export const PATH_HEADER = 'x-afl-path';

/** True for the information-site home page (/fr, /en, /zh-CN), which uses full-width sections. */
export function isLocaleHomePath(pathname: string | null | undefined): boolean {
  return Boolean(pathname && /^\/(fr|en|zh-CN)\/?$/.test(pathname));
}

/** Phones only: tablets (iPad, Android tablets without "Mobile") get the website. */
export function isPhoneUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  if (/iPad|Tablet/i.test(userAgent)) return false;
  return /iPhone|iPod|Android.+Mobile|Windows Phone|IEMobile|Opera Mini|BlackBerry|webOS|Mobile Safari|MicroMessenger.+Mobile|\bMobile\b/i.test(
    userAgent
  );
}

export function parseViewMode(value: string | null | undefined): ViewMode | null {
  return value === 'app' || value === 'site' ? value : null;
}

/** Explicit choice (query or cookie) wins; otherwise phones get the app view. */
export function resolveViewMode(params: {
  userAgent: string | null | undefined;
  cookieValue?: string | null;
  queryValue?: string | null;
}): ViewMode {
  return (
    parseViewMode(params.queryValue) ??
    parseViewMode(params.cookieValue) ??
    (isPhoneUserAgent(params.userAgent) ? 'app' : 'site')
  );
}
