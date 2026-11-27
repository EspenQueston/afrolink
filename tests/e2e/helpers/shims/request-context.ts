import { AsyncLocalStorage } from 'node:async_hooks';

export interface CookieSerializeOptions {
  path?: string;
  domain?: string;
  maxAge?: number;
  expires?: Date | string | number;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: 'lax' | 'strict' | 'none' | boolean;
}

export interface ResponseCookieEntry {
  name: string;
  value: string;
  options?: CookieSerializeOptions;
}

export interface RequestContextState {
  url: URL;
  pathname: string;
  params: Record<string, string | string[]>;
  headers: Headers;
  requestCookies: Map<string, string>;
  responseCookies: ResponseCookieEntry[];
}

const requestContextStorage = new AsyncLocalStorage<RequestContextState>();

export function runWithRequestContext<T>(state: RequestContextState, fn: () => T): T {
  return requestContextStorage.run(state, fn);
}

export function getRequestContext(): RequestContextState | undefined {
  return requestContextStorage.getStore();
}

export function formatSetCookieHeader(entry: ResponseCookieEntry): string {
  const parts: string[] = [`${entry.name}=${encodeURIComponent(entry.value)}`];
  const opts = entry.options ?? {};

  parts.push(`Path=${opts.path ?? '/'}`);
  if (opts.domain) {
    parts.push(`Domain=${opts.domain}`);
  }
  if (typeof opts.maxAge === 'number') {
    parts.push(`Max-Age=${Math.floor(opts.maxAge)}`);
  }
  if (opts.expires !== undefined) {
    const date =
      opts.expires instanceof Date ? opts.expires : new Date(opts.expires);
    if (!Number.isNaN(date.getTime())) {
      parts.push(`Expires=${date.toUTCString()}`);
    }
  }
  if (opts.httpOnly) {
    parts.push('HttpOnly');
  }
  if (opts.secure) {
    parts.push('Secure');
  }
  if (opts.sameSite === true) {
    parts.push('SameSite=Strict');
  } else if (typeof opts.sameSite === 'string') {
    const normalized =
      opts.sameSite.charAt(0).toUpperCase() + opts.sameSite.slice(1).toLowerCase();
    parts.push(`SameSite=${normalized}`);
  }

  return parts.join('; ');
}
