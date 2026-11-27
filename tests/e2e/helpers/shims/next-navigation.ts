import { getRequestContext } from './request-context';

export type RedirectTypeValue = 'push' | 'replace';

export const RedirectType = {
  push: 'push' as const,
  replace: 'replace' as const
};

export interface NextRedirectError extends Error {
  digest: string;
}

export interface NextHttpFallbackError extends Error {
  digest: string;
}

export function redirect(url: string, type: RedirectTypeValue = 'replace'): never {
  const err = new Error('NEXT_REDIRECT') as NextRedirectError;
  err.digest = `NEXT_REDIRECT;${type};${url};307;`;
  throw err;
}

export function permanentRedirect(url: string, type: RedirectTypeValue = 'replace'): never {
  const err = new Error('NEXT_REDIRECT') as NextRedirectError;
  err.digest = `NEXT_REDIRECT;${type};${url};308;`;
  throw err;
}

export function notFound(): never {
  const err = new Error('NEXT_HTTP_ERROR_FALLBACK;404') as NextHttpFallbackError;
  err.digest = 'NEXT_HTTP_ERROR_FALLBACK;404';
  throw err;
}

export function forbidden(): never {
  const err = new Error('NEXT_HTTP_ERROR_FALLBACK;403') as NextHttpFallbackError;
  err.digest = 'NEXT_HTTP_ERROR_FALLBACK;403';
  throw err;
}

export function unauthorized(): never {
  const err = new Error('NEXT_HTTP_ERROR_FALLBACK;401') as NextHttpFallbackError;
  err.digest = 'NEXT_HTTP_ERROR_FALLBACK;401';
  throw err;
}

export function parseNextNavigationError(
  error: unknown
):
  | { kind: 'redirect'; location: string; status: number }
  | { kind: 'http_fallback'; status: number }
  | null {
  if (!error || typeof error !== 'object') {
    return null;
  }
  const digest = (error as { digest?: unknown }).digest;
  if (typeof digest !== 'string') {
    return null;
  }
  if (digest.startsWith('NEXT_REDIRECT;')) {
    const parts = digest.split(';');
    const location = parts[2] ?? '/';
    const status = Number(parts[3] ?? '307') || 307;
    return { kind: 'redirect', location, status };
  }
  if (digest.startsWith('NEXT_HTTP_ERROR_FALLBACK;')) {
    const parts = digest.split(';');
    const status = Number(parts[1] ?? '404') || 404;
    return { kind: 'http_fallback', status };
  }
  return null;
}

export function usePathname(): string {
  const ctx = getRequestContext();
  return ctx?.pathname ?? '/';
}

export function useSearchParams(): URLSearchParams {
  const ctx = getRequestContext();
  return new URLSearchParams(ctx?.url.search ?? '');
}

export function useParams<T extends Record<string, string | string[]> = Record<string, string | string[]>>(): T {
  const ctx = getRequestContext();
  return (ctx?.params ?? {}) as T;
}

export function useRouter() {
  return {
    push(_href: string) {},
    replace(_href: string) {},
    prefetch(_href: string) {},
    back() {},
    forward() {},
    refresh() {}
  };
}

export function useSelectedLayoutSegment(): string | null {
  const segments = useSelectedLayoutSegments();
  return segments[0] ?? null;
}

export function useSelectedLayoutSegments(): string[] {
  const pathname = usePathname();
  return pathname.split('/').filter(Boolean);
}
