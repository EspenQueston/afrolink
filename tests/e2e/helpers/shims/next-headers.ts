import {
  getRequestContext,
  type CookieSerializeOptions
} from './request-context';

export interface RequestCookie {
  name: string;
  value: string;
}

export interface ResponseCookieInput extends CookieSerializeOptions {
  name: string;
  value: string;
}

export interface CookieStoreShim {
  get(name: string): RequestCookie | undefined;
  getAll(name?: string): RequestCookie[];
  has(name: string): boolean;
  set(name: string, value: string, options?: CookieSerializeOptions): CookieStoreShim;
  set(cookie: ResponseCookieInput): CookieStoreShim;
  delete(name: string | { name: string; path?: string; domain?: string }): CookieStoreShim;
  toString(): string;
  [Symbol.iterator](): IterableIterator<[string, RequestCookie]>;
}

export async function cookies(): Promise<CookieStoreShim> {
  const ctx = getRequestContext();
  const jar = ctx?.requestCookies ?? new Map<string, string>();
  const out = ctx?.responseCookies ?? [];

  const store: CookieStoreShim = {
    get(name: string) {
      const value = jar.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
    getAll(name?: string) {
      if (name !== undefined) {
        const value = jar.get(name);
        return value !== undefined ? [{ name, value }] : [];
      }
      return Array.from(jar.entries()).map(([k, v]) => ({ name: k, value: v }));
    },
    has(name: string) {
      return jar.has(name);
    },
    set(
      nameOrObj: string | ResponseCookieInput,
      value?: string,
      options?: CookieSerializeOptions
    ) {
      if (typeof nameOrObj === 'string') {
        const val = value ?? '';
        jar.set(nameOrObj, val);
        out.push({ name: nameOrObj, value: val, options });
      } else {
        const { name, value: val, ...rest } = nameOrObj;
        jar.set(name, val);
        out.push({ name, value: val, options: rest });
      }
      return store;
    },
    delete(nameOrObj: string | { name: string; path?: string; domain?: string }) {
      const name = typeof nameOrObj === 'string' ? nameOrObj : nameOrObj.name;
      const path = typeof nameOrObj === 'string' ? '/' : (nameOrObj.path ?? '/');
      const domain = typeof nameOrObj === 'string' ? undefined : nameOrObj.domain;
      jar.delete(name);
      out.push({
        name,
        value: '',
        options: {
          path,
          domain,
          maxAge: 0,
          expires: new Date(0)
        }
      });
      return store;
    },
    toString() {
      return Array.from(jar.entries())
        .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
        .join('; ');
    },
    [Symbol.iterator]() {
      const entries: Array<[string, RequestCookie]> = Array.from(jar.entries()).map(
        ([k, v]) => [k, { name: k, value: v }]
      );
      return entries[Symbol.iterator]();
    }
  };

  return store;
}

export async function headers(): Promise<Headers> {
  const ctx = getRequestContext();
  return new Headers(ctx?.headers);
}

export async function draftMode(): Promise<{
  isEnabled: boolean;
  enable: () => void;
  disable: () => void;
}> {
  return {
    isEnabled: false,
    enable() {
      // no-op in E2E route shim
    },
    disable() {
      // no-op in E2E route shim
    }
  };
}
