import crypto from 'node:crypto';
import React from 'react';
import { prerenderToNodeStream } from 'react-dom/static';
import { NextRequest } from 'next/server';
import {
  formatSetCookieHeader,
  runWithRequestContext,
  type ResponseCookieEntry
} from './shims/request-context';
import { parseNextNavigationError } from './shims/next-navigation';

export type E2EMode = 'route' | 'http';

export interface CreateE2EClientOptions {
  mode?: E2EMode;
  baseUrl?: string;
  adminBaseUrl?: string;
  locale?: 'fr' | 'en';
  fetch?: typeof globalThis.fetch;
  fetchImpl?: typeof globalThis.fetch;
}

export interface E2ERequestOptions {
  body?: unknown;
  headers?: Record<string, string>;
  cookies?: Record<string, string>;
  idempotencyKey?: string;
  omitIdempotencyKey?: boolean;
  locale?: 'fr' | 'en';
  followRedirects?: boolean;
}

export interface E2EResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  cookies: Record<string, string>;
  rawBody: string;
  json<R = T>(): R;
  text(): string;
}

export interface E2EHtmlResponse extends E2EResponse<string> {
  html: string;
  location: string | null;
}

export interface E2EClient {
  readonly mode: E2EMode;
  readonly cookieJar: Map<string, string>;
  setCookie(name: string, value: string): void;
  clearCookies(): void;
  webRequest<T = unknown>(
    method: string,
    path: string,
    opts?: E2ERequestOptions
  ): Promise<E2EResponse<T>>;
  adminRequest<T = unknown>(
    method: string,
    path: string,
    opts?: E2ERequestOptions
  ): Promise<E2EResponse<T>>;
  webPage(
    path: string,
    opts?: Omit<E2ERequestOptions, 'body'>
  ): Promise<E2EHtmlResponse>;
  adminPage(
    path: string,
    opts?: Omit<E2ERequestOptions, 'body'>
  ): Promise<E2EHtmlResponse>;
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const SAFE_IDEMPOTENCY_KEY_CHAR = /[^a-zA-Z0-9._:-]/g;

export function generateIdempotencyKey(prefix = 'e2e'): string {
  const cleanPrefix = (prefix.replace(SAFE_IDEMPOTENCY_KEY_CHAR, '-') || 'e2e').slice(
    0,
    91
  );
  return `${cleanPrefix}-${crypto.randomUUID()}`;
}

// Lazy glob discovery of apps/web and apps/admin so M1-M4 files are picked up automatically
const webRouteModules = import.meta.glob([
  '../../../apps/web/app/**/route.ts',
  '../../../apps/web/app/**/route.tsx',
  '../../../apps/web/app/**/route.js'
]);
const webPageModules = import.meta.glob([
  '../../../apps/web/app/**/page.ts',
  '../../../apps/web/app/**/page.tsx',
  '../../../apps/web/app/**/page.js'
]);
const webLayoutModules = import.meta.glob([
  '../../../apps/web/app/**/layout.ts',
  '../../../apps/web/app/**/layout.tsx',
  '../../../apps/web/app/**/layout.js'
]);
const webMetadataRouteModules = import.meta.glob([
  '../../../apps/web/app/sitemap.ts',
  '../../../apps/web/app/sitemap.js',
  '../../../apps/web/app/manifest.ts',
  '../../../apps/web/app/manifest.js',
  '../../../apps/web/app/robots.ts',
  '../../../apps/web/app/robots.js'
]);
const webMiddlewareModules = import.meta.glob([
  '../../../apps/web/middleware.ts',
  '../../../apps/web/middleware.js'
]);
const webConfigModules = import.meta.glob([
  '../../../apps/web/next.config.ts',
  '../../../apps/web/next.config.mjs',
  '../../../apps/web/next.config.js'
]);

const adminRouteModules = import.meta.glob([
  '../../../apps/admin/app/**/route.ts',
  '../../../apps/admin/app/**/route.tsx',
  '../../../apps/admin/app/**/route.js'
]);
const adminPageModules = import.meta.glob([
  '../../../apps/admin/app/**/page.ts',
  '../../../apps/admin/app/**/page.tsx',
  '../../../apps/admin/app/**/page.js'
]);
const adminLayoutModules = import.meta.glob([
  '../../../apps/admin/app/**/layout.ts',
  '../../../apps/admin/app/**/layout.tsx',
  '../../../apps/admin/app/**/layout.js'
]);
const adminMiddlewareModules = import.meta.glob([
  '../../../apps/admin/middleware.ts',
  '../../../apps/admin/middleware.js'
]);
const adminConfigModules = import.meta.glob([
  '../../../apps/admin/next.config.ts',
  '../../../apps/admin/next.config.mjs',
  '../../../apps/admin/next.config.js'
]);

type AppTarget = 'web' | 'admin';

interface SegmentDescriptor {
  raw: string;
  kind: 'static' | 'dynamic' | 'catchall' | 'optional-catchall';
  paramName?: string;
}

interface DiscoveredEntry {
  filePath: string;
  appDirPath: string; // e.g. '' for app root, or '[locale]/places/[slug]'
  urlSegments: SegmentDescriptor[];
  loader: () => Promise<Record<string, unknown>>;
}

interface MetadataTree {
  title?: string | { default?: string; template?: string; absolute?: string } | null;
  description?: string | null;
  robots?:
    | string
    | {
        index?: boolean;
        follow?: boolean;
      }
    | null;
  alternates?: {
    canonical?: string | null;
    languages?: Record<string, string | undefined>;
  };
}

function normalizeGlobKey(key: string): string {
  return key.replace(/\\/g, '/');
}

function isRouteGroupSegment(segment: string): boolean {
  return segment.startsWith('(') && segment.endsWith(')');
}

function parseSegmentDescriptor(raw: string): SegmentDescriptor {
  if (raw.startsWith('[[...') && raw.endsWith(']]')) {
    return { raw, kind: 'optional-catchall', paramName: raw.slice(5, -2) };
  }
  if (raw.startsWith('[...') && raw.endsWith(']')) {
    return { raw, kind: 'catchall', paramName: raw.slice(4, -1) };
  }
  if (raw.startsWith('[') && raw.endsWith(']')) {
    return { raw, kind: 'dynamic', paramName: raw.slice(1, -1) };
  }
  return { raw, kind: 'static' };
}

function extractAppDirPath(filePath: string, app: AppTarget): string {
  const marker = `/apps/${app}/app/`;
  const normalized = normalizeGlobKey(filePath);
  const idx = normalized.indexOf(marker);
  if (idx === -1) {
    return '';
  }
  const rel = normalized.slice(idx + marker.length);
  const lastSlash = rel.lastIndexOf('/');
  return lastSlash === -1 ? '' : rel.slice(0, lastSlash);
}

function buildDiscoveredEntries(
  globMap: Record<string, () => Promise<unknown>>,
  app: AppTarget
): DiscoveredEntry[] {
  return Object.entries(globMap).map(([filePath, loader]) => {
    const appDirPath = extractAppDirPath(filePath, app);
    const rawSegments = appDirPath ? appDirPath.split('/').filter(Boolean) : [];
    const urlSegments = rawSegments
      .filter((seg) => !isRouteGroupSegment(seg))
      .map(parseSegmentDescriptor);
    return {
      filePath: normalizeGlobKey(filePath),
      appDirPath,
      urlSegments,
      loader: loader as () => Promise<Record<string, unknown>>
    };
  });
}

interface MatchResult {
  entry: DiscoveredEntry;
  params: Record<string, string | string[]>;
  score: number;
}

function tryDecodeUriSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function matchUrlToEntries(
  pathname: string,
  entries: DiscoveredEntry[]
): MatchResult | null {
  const pathSegments = pathname.split('/').filter(Boolean);
  let best: MatchResult | null = null;

  for (const entry of entries) {
    const pattern = entry.urlSegments;
    const params: Record<string, string | string[]> = {};
    let pIdx = 0;
    let sIdx = 0;
    let matched = true;
    let score = 0;

    while (pIdx < pattern.length) {
      const seg = pattern[pIdx];
      if (!seg) break;

      if (seg.kind === 'optional-catchall') {
        const remainingRaw = pathSegments.slice(sIdx);
        const remaining: string[] = [];
        for (const part of remainingRaw) {
          const decoded = tryDecodeUriSegment(part);
          if (decoded === null) {
            return null;
          }
          remaining.push(decoded);
        }
        if (seg.paramName) {
          params[seg.paramName] = remaining;
        }
        sIdx = pathSegments.length;
        pIdx += 1;
        score += 1;
        break;
      }

      if (seg.kind === 'catchall') {
        const remainingRaw = pathSegments.slice(sIdx);
        if (remainingRaw.length === 0) {
          matched = false;
          break;
        }
        const remaining: string[] = [];
        for (const part of remainingRaw) {
          const decoded = tryDecodeUriSegment(part);
          if (decoded === null) {
            return null;
          }
          remaining.push(decoded);
        }
        if (seg.paramName) {
          params[seg.paramName] = remaining;
        }
        sIdx = pathSegments.length;
        pIdx += 1;
        score += 10;
        break;
      }

      const actual = pathSegments[sIdx];
      if (actual === undefined) {
        matched = false;
        break;
      }

      if (seg.kind === 'static') {
        if (actual !== seg.raw) {
          matched = false;
          break;
        }
        score += 1000;
      } else if (seg.kind === 'dynamic') {
        const decoded = tryDecodeUriSegment(actual);
        if (decoded === null) {
          return null;
        }
        if (seg.paramName) {
          params[seg.paramName] = decoded;
        }
        score += 100;
      }

      pIdx += 1;
      sIdx += 1;
    }

    if (matched && pIdx === pattern.length && sIdx === pathSegments.length) {
      // Exact root path bonus
      if (pattern.length === 0 && pathSegments.length === 0) {
        score += 1000;
      }
      if (!best || score > best.score) {
        best = { entry, params, score };
      }
    }
  }

  return best;
}

function collectAncestorLayouts(
  appDirPath: string,
  layoutEntries: DiscoveredEntry[]
): DiscoveredEntry[] {
  const segments = appDirPath ? appDirPath.split('/').filter(Boolean) : [];
  const candidateDirs: string[] = [''];
  for (let i = 1; i <= segments.length; i += 1) {
    candidateDirs.push(segments.slice(0, i).join('/'));
  }

  const byDir = new Map<string, DiscoveredEntry>();
  for (const entry of layoutEntries) {
    byDir.set(entry.appDirPath, entry);
  }

  const result: DiscoveredEntry[] = [];
  for (const dir of candidateDirs) {
    const found = byDir.get(dir);
    if (found) {
      result.push(found);
    }
  }
  return result;
}

const moduleCache = new Map<string, Record<string, unknown>>();

async function loadCachedModule(
  filePath: string,
  loader: () => Promise<Record<string, unknown>>
): Promise<Record<string, unknown>> {
  const cached = moduleCache.get(filePath);
  if (cached) {
    return cached;
  }
  const mod = await loader();
  moduleCache.set(filePath, mod);
  return mod;
}

function parseSetCookieStrings(headers: Headers): string[] {
  const headerWithGetSetCookie = headers as Headers & {
    getSetCookie?: () => string[];
  };
  if (typeof headerWithGetSetCookie.getSetCookie === 'function') {
    return headerWithGetSetCookie.getSetCookie();
  }
  const raw = headers.get('set-cookie');
  if (!raw) return [];
  return raw.split(/,(?=[^;]+=[^;]+)/);
}

interface ScopedCookieEntry {
  name: string;
  value: string;
  origin: string | null;
  path: string;
}

function matchesCookiePath(requestPath: string, cookiePath: string): boolean {
  if (cookiePath === '/') return true;
  const prefix = cookiePath.endsWith('/') ? cookiePath : `${cookiePath}/`;
  return requestPath === cookiePath || requestPath.startsWith(prefix);
}

class ScopedCookieJar extends Map<string, string> {
  private readonly scoped = new Map<string, ScopedCookieEntry>();

  private scopeKey(origin: string | null, path: string, name: string): string {
    return `${origin ?? '*'}\0${path}\0${name}`;
  }

  private syncFlatViewForName(name: string): void {
    let latest: ScopedCookieEntry | undefined;
    for (const entry of this.scoped.values()) {
      if (entry.name === name) {
        latest = entry;
      }
    }
    if (latest) {
      super.set(name, latest.value);
    } else {
      super.delete(name);
    }
  }

  override set(name: string, value: string): this {
    this.setScoped(name, value, null, '/');
    return this;
  }

  override delete(name: string): boolean {
    let removed = false;
    for (const [key, entry] of this.scoped.entries()) {
      if (entry.name === name) {
        this.scoped.delete(key);
        removed = true;
      }
    }
    super.delete(name);
    return removed;
  }

  override clear(): void {
    this.scoped.clear();
    super.clear();
  }

  setScoped(name: string, value: string, origin: string | null, path = '/'): void {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const key = this.scopeKey(origin, normalizedPath, name);
    this.scoped.delete(key);
    this.scoped.set(key, { name, value, origin, path: normalizedPath });
    super.set(name, value);
  }

  deleteScoped(name: string, origin: string | null, path = '/'): void {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    if (origin !== null) {
      this.scoped.delete(this.scopeKey(origin, normalizedPath, name));
    }
    this.scoped.delete(this.scopeKey(null, normalizedPath, name));
    this.syncFlatViewForName(name);
  }

  getMatchingCookies(origin: string, pathname: string): Map<string, string> {
    const matches: ScopedCookieEntry[] = [];
    for (const entry of this.scoped.values()) {
      if (entry.origin !== null && entry.origin !== origin) {
        continue;
      }
      if (!matchesCookiePath(pathname, entry.path)) {
        continue;
      }
      matches.push(entry);
    }
    matches.sort((a, b) => {
      const originWeightA = a.origin === null ? 0 : 1;
      const originWeightB = b.origin === null ? 0 : 1;
      if (originWeightA !== originWeightB) {
        return originWeightA - originWeightB;
      }
      return a.path.length - b.path.length;
    });

    const result = new Map<string, string>();
    for (const entry of matches) {
      result.set(entry.name, entry.value);
    }
    return result;
  }
}

function applySetCookiesToJar(
  setCookies: string[],
  jar: ScopedCookieJar,
  origin: string
): Record<string, string> {
  const updated: Record<string, string> = {};
  for (const cookieStr of setCookies) {
    const parts = cookieStr.split(';').map((p) => p.trim());
    const nameValue = parts[0];
    if (!nameValue) continue;
    const eqIdx = nameValue.indexOf('=');
    if (eqIdx <= 0) continue;
    const name = nameValue.slice(0, eqIdx).trim();
    const rawValue = nameValue.slice(eqIdx + 1).trim();
    let decodedValue = rawValue;
    try {
      decodedValue = decodeURIComponent(rawValue);
    } catch {
      decodedValue = rawValue;
    }

    let cookiePath = '/';
    let hasMaxAge = false;
    let maxAgeDeleted = false;
    let expiresDeleted = false;

    for (const rawAttr of parts.slice(1)) {
      const attrEq = rawAttr.indexOf('=');
      const attrName = (attrEq === -1 ? rawAttr : rawAttr.slice(0, attrEq))
        .trim()
        .toLowerCase();
      const attrVal = attrEq === -1 ? '' : rawAttr.slice(attrEq + 1).trim();

      if (attrName === 'path' && attrVal) {
        cookiePath = attrVal.startsWith('/') ? attrVal : `/${attrVal}`;
      } else if (attrName === 'max-age' && attrVal !== '') {
        const maxAge = Number(attrVal);
        if (Number.isFinite(maxAge)) {
          hasMaxAge = true;
          if (maxAge <= 0) {
            maxAgeDeleted = true;
          }
        }
      } else if (attrName === 'expires' && attrVal !== '') {
        const expiresMs = Date.parse(attrVal);
        if (!Number.isNaN(expiresMs) && expiresMs <= Date.now()) {
          expiresDeleted = true;
        }
      }
    }

    const isDeleted = hasMaxAge ? maxAgeDeleted : expiresDeleted;

    if (isDeleted) {
      jar.deleteScoped(name, origin, cookiePath);
      updated[name] = '';
    } else {
      jar.setScoped(name, decodedValue, origin, cookiePath);
      updated[name] = decodedValue;
    }
  }
  return updated;
}

function buildCookieHeader(
  jar: ScopedCookieJar,
  origin: string,
  pathname: string,
  overrideCookies?: Record<string, string>
): string {
  const merged = jar.getMatchingCookies(origin, pathname);
  if (overrideCookies) {
    for (const [k, v] of Object.entries(overrideCookies)) {
      merged.set(k, v);
    }
  }
  return Array.from(merged.entries())
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('; ');
}

function parseCookieHeaderMap(cookieHeader: string): Map<string, string> {
  const map = new Map<string, string>();
  if (!cookieHeader.trim()) return map;
  for (const pair of cookieHeader.split(';')) {
    const trimmed = pair.trim();
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const name = trimmed.slice(0, eqIdx).trim();
    const rawVal = trimmed.slice(eqIdx + 1).trim();
    try {
      map.set(name, decodeURIComponent(rawVal));
    } catch {
      map.set(name, rawVal);
    }
  }
  return map;
}

function createE2EResponse<T = unknown>(
  status: number,
  headers: Headers,
  rawBody: string,
  cookies: Record<string, string>
): E2EResponse<T> {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers,
    cookies,
    rawBody,
    json<R = T>(): R {
      return JSON.parse(rawBody) as R;
    },
    text(): string {
      return rawBody;
    }
  };
}

function createE2EHtmlResponse(
  status: number,
  headers: Headers,
  rawBody: string,
  cookies: Record<string, string>
): E2EHtmlResponse {
  const base = createE2EResponse<string>(status, headers, rawBody, cookies);
  return {
    ...base,
    html: rawBody,
    location: headers.get('location')
  };
}

export function matchesConfigSourcePattern(pathname: string, source: string): boolean {
  if (source === '/(.*)') return true;
  const regexStr = source.replace(
    /:([a-zA-Z0-9_]+)(?:\(([^)]+)\))?([*+])?/g,
    (_full, _name: string, group?: string, quantifier?: string) => {
      const inner = group ? `(?:${group})` : '[^/]+';
      if (quantifier === '*') {
        return group ? `${inner}*` : '.*';
      }
      if (quantifier === '+') {
        return group ? `${inner}+` : '.+';
      }
      return inner;
    }
  );
  try {
    return new RegExp(`^${regexStr}$`).test(pathname);
  } catch {
    return pathname === source;
  }
}

export function applyRedirectTransition(
  status: number,
  method: string,
  body: string | undefined
): { method: string; body: string | undefined } {
  if (status === 301 || status === 302 || status === 303) {
    return { method: 'GET', body: undefined };
  }
  return { method, body };
}

function matchesMiddlewareConfig(pathname: string, matcher: unknown): boolean {
  if (!matcher) {
    return (
      !pathname.startsWith('/_next/static') &&
      !pathname.startsWith('/_next/image') &&
      pathname !== '/favicon.ico'
    );
  }
  const patterns = Array.isArray(matcher) ? matcher : [matcher];
  return patterns.some((item) => {
    const source =
      typeof item === 'string'
        ? item
        : item && typeof item === 'object' && 'source' in item
          ? String((item as { source: unknown }).source)
          : null;
    if (!source) return false;
    return matchesConfigSourcePattern(pathname, source);
  });
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function mergeMetadata(chain: MetadataTree[]): MetadataTree {
  const merged: MetadataTree = {};
  for (const item of chain) {
    if (item.title !== undefined) merged.title = item.title;
    if (item.description !== undefined) merged.description = item.description;
    if (item.robots !== undefined) merged.robots = item.robots;
    if (item.alternates) {
      merged.alternates = {
        canonical: item.alternates.canonical ?? merged.alternates?.canonical,
        languages: {
          ...(merged.alternates?.languages ?? {}),
          ...(item.alternates.languages ?? {})
        }
      };
    }
  }
  return merged;
}

function renderMetadataHeadTags(meta: MetadataTree): string {
  const tags: string[] = [];
  const rawTitle = meta.title;
  const resolvedTitle =
    typeof rawTitle === 'string'
      ? rawTitle
      : rawTitle && typeof rawTitle === 'object'
        ? (rawTitle.absolute ?? rawTitle.default ?? '')
        : '';

  if (resolvedTitle) {
    tags.push(`<title>${escapeHtmlText(resolvedTitle)}</title>`);
  }
  if (meta.description) {
    tags.push(
      `<meta name="description" content="${escapeHtmlAttr(meta.description)}" />`
    );
  }
  if (meta.robots) {
    const robotsValue =
      typeof meta.robots === 'string'
        ? meta.robots
        : [
            meta.robots.index === false ? 'noindex' : 'index',
            meta.robots.follow === false ? 'nofollow' : 'follow'
          ].join(', ');
    tags.push(`<meta name="robots" content="${escapeHtmlAttr(robotsValue)}" />`);
  }
  if (meta.alternates?.canonical) {
    tags.push(
      `<link rel="canonical" href="${escapeHtmlAttr(meta.alternates.canonical)}" />`
    );
  }
  if (meta.alternates?.languages) {
    for (const [lang, href] of Object.entries(meta.alternates.languages)) {
      if (href) {
        tags.push(
          `<link rel="alternate" hreflang="${escapeHtmlAttr(lang)}" href="${escapeHtmlAttr(href)}" />`
        );
      }
    }
  }
  return tags.join('');
}

function injectMetadataIntoHtml(html: string, headTags: string): string {
  if (!headTags) return html;
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (match) => `${match}${headTags}`);
  }
  if (/<html[^>]*>/i.test(html)) {
    return html.replace(/<html[^>]*>/i, (match) => `${match}<head>${headTags}</head>`);
  }
  return `<head>${headTags}</head>${html}`;
}

async function renderReactStreamToString(
  element: React.ReactElement
): Promise<string> {
  let capturedNavError: unknown = null;

  const result = await prerenderToNodeStream(element, {
    onError(error: unknown) {
      if (parseNextNavigationError(error)) {
        capturedNavError = error;
      }
    }
  });

  if (capturedNavError) {
    throw capturedNavError;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of result.prelude as AsyncIterable<Buffer | string | Uint8Array>) {
    if (typeof chunk === 'string') {
      chunks.push(Buffer.from(chunk, 'utf8'));
    } else {
      chunks.push(Buffer.from(chunk));
    }
  }
  return Buffer.concat(chunks).toString('utf8');
}

function serializeSitemapXml(
  entries: Array<{
    url: string;
    lastModified?: string | Date;
    alternates?: { languages?: Record<string, string> };
  }>
): string {
  const urls = entries
    .map((entry) => {
      const lastMod = entry.lastModified
        ? `<lastmod>${new Date(entry.lastModified).toISOString()}</lastmod>`
        : '';
      const alternates = entry.alternates?.languages
        ? Object.entries(entry.alternates.languages)
            .map(
              ([lang, href]) =>
                `<xhtml:link rel="alternate" hreflang="${escapeHtmlAttr(lang)}" href="${escapeHtmlAttr(href)}" />`
            )
            .join('')
        : '';
      return `<url><loc>${escapeHtmlText(entry.url)}</loc>${lastMod}${alternates}</url>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls}</urlset>`;
}

function serializeRobotsTxt(robotsConfig: {
  rules:
    | { userAgent?: string | string[]; allow?: string | string[]; disallow?: string | string[] }
    | Array<{ userAgent?: string | string[]; allow?: string | string[]; disallow?: string | string[] }>;
  sitemap?: string | string[];
}): string {
  const rulesList = Array.isArray(robotsConfig.rules)
    ? robotsConfig.rules
    : [robotsConfig.rules];
  const lines: string[] = [];

  for (const rule of rulesList) {
    const agents = Array.isArray(rule.userAgent)
      ? rule.userAgent
      : [rule.userAgent ?? '*'];
    for (const agent of agents) {
      lines.push(`User-Agent: ${agent}`);
    }
    const allows = rule.allow
      ? Array.isArray(rule.allow)
        ? rule.allow
        : [rule.allow]
      : [];
    for (const a of allows) {
      lines.push(`Allow: ${a}`);
    }
    const disallows = rule.disallow
      ? Array.isArray(rule.disallow)
        ? rule.disallow
        : [rule.disallow]
      : [];
    for (const d of disallows) {
      lines.push(`Disallow: ${d}`);
    }
  }

  if (robotsConfig.sitemap) {
    const sitemaps = Array.isArray(robotsConfig.sitemap)
      ? robotsConfig.sitemap
      : [robotsConfig.sitemap];
    for (const sm of sitemaps) {
      lines.push(`Sitemap: ${sm}`);
    }
  }

  return `${lines.join('\n')}\n`;
}

export function createE2EClient(options: CreateE2EClientOptions = {}): E2EClient {
  const mode: E2EMode =
    options.mode ?? (process.env.E2E_BASE_URL ? 'http' : 'route');
  const baseUrl = (
    options.baseUrl ??
    process.env.E2E_BASE_URL ??
    'http://localhost:3000'
  ).replace(/\/+$/, '');
  const adminBaseUrl = (
    options.adminBaseUrl ??
    process.env.E2E_ADMIN_BASE_URL ??
    'http://localhost:3001'
  ).replace(/\/+$/, '');

  const fetchFn = options.fetch ?? options.fetchImpl ?? globalThis.fetch;
  const cookieJar = new ScopedCookieJar();

  async function applyNextConfigHeaders(
    app: AppTarget,
    pathname: string,
    headers: Headers
  ): Promise<void> {
    const configGlobs = app === 'web' ? webConfigModules : adminConfigModules;
    const entries = Object.entries(configGlobs);
    if (entries.length === 0) return;

    const [filePath, loader] = entries[0]!;
    const mod = await loadCachedModule(
      normalizeGlobKey(filePath),
      loader as () => Promise<Record<string, unknown>>
    );
    const config = (mod.default ?? mod) as {
      headers?: () => Promise<
        Array<{ source: string; headers: Array<{ key: string; value: string }> }>
      >;
    };
    if (typeof config?.headers !== 'function') return;

    const rules = await config.headers();
    for (const rule of rules) {
      if (matchesConfigSourcePattern(pathname, rule.source)) {
        for (const h of rule.headers) {
          if (!headers.has(h.key)) {
            headers.set(h.key, h.value);
          }
        }
      }
    }
  }

  async function executeHttpRequest(
    targetOrigin: string,
    method: string,
    reqPath: string,
    opts: E2ERequestOptions = {}
  ): Promise<{ status: number; headers: Headers; rawBody: string; cookies: Record<string, string> }> {
    const upperMethod = method.toUpperCase();
    let currentUrl = new URL(
      reqPath.startsWith('http://') || reqPath.startsWith('https://')
        ? reqPath
        : `${targetOrigin}${reqPath.startsWith('/') ? reqPath : `/${reqPath}`}`
    );

    if (opts.locale && !currentUrl.searchParams.has('locale')) {
      currentUrl.searchParams.set('locale', opts.locale);
    }

    let currentMethod = upperMethod;
    let bodyPayload: string | undefined;
    if (
      opts.body !== undefined &&
      currentMethod !== 'GET' &&
      currentMethod !== 'HEAD'
    ) {
      bodyPayload =
        typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
    }

    const baseHeaders = new Headers(opts.headers);
    if (bodyPayload !== undefined && !baseHeaders.has('content-type')) {
      baseHeaders.set('content-type', 'application/json');
    }
    if (!baseHeaders.has('x-request-id')) {
      baseHeaders.set('x-request-id', crypto.randomUUID());
    }
    if (MUTATING_METHODS.has(currentMethod) && !opts.omitIdempotencyKey) {
      const key = opts.idempotencyKey ?? baseHeaders.get('idempotency-key');
      baseHeaders.set('idempotency-key', key ?? generateIdempotencyKey('e2e'));
    }

    const collectedCookies: Record<string, string> = {};
    const maxHops = opts.followRedirects ? 10 : 0;

    for (let hop = 0; hop <= maxHops; hop += 1) {
      const reqHeaders = new Headers(baseHeaders);
      const cookieStr = buildCookieHeader(
        cookieJar,
        currentUrl.origin,
        currentUrl.pathname,
        opts.cookies
      );
      if (cookieStr) {
        reqHeaders.set('cookie', cookieStr);
      }

      const init: RequestInit = {
        method: currentMethod,
        headers: reqHeaders,
        redirect: 'manual'
      };
      if (bodyPayload !== undefined && currentMethod !== 'GET' && currentMethod !== 'HEAD') {
        init.body = bodyPayload;
      }

      const res = await fetchFn(currentUrl.toString(), init);
      const resHeaders = new Headers(res.headers);
      const setCookies = parseSetCookieStrings(resHeaders);
      Object.assign(
        collectedCookies,
        applySetCookiesToJar(setCookies, cookieJar, currentUrl.origin)
      );

      const isRedirect =
        res.status >= 300 && res.status < 400 && resHeaders.has('location');
      if (opts.followRedirects && isRedirect && hop < maxHops) {
        const location = resHeaders.get('location')!;
        currentUrl = new URL(location, currentUrl);
        const transitioned = applyRedirectTransition(
          res.status,
          currentMethod,
          bodyPayload
        );
        currentMethod = transitioned.method;
        bodyPayload = transitioned.body;
        continue;
      }

      const rawBody = await res.text();
      return {
        status: res.status,
        headers: resHeaders,
        rawBody,
        cookies: collectedCookies
      };
    }

    throw new Error(`Too many redirects for ${reqPath}`);
  }

  async function executeRouteDispatch(
    app: AppTarget,
    method: string,
    reqPath: string,
    opts: E2ERequestOptions = {},
    preferPage = false
  ): Promise<{ status: number; headers: Headers; rawBody: string; cookies: Record<string, string> }> {
    const origin = app === 'web' ? baseUrl : adminBaseUrl;
    const upperMethod = method.toUpperCase();
    let currentUrl = new URL(
      reqPath.startsWith('http://') || reqPath.startsWith('https://')
        ? reqPath
        : `${origin}${reqPath.startsWith('/') ? reqPath : `/${reqPath}`}`
    );

    if (opts.locale && !currentUrl.searchParams.has('locale')) {
      currentUrl.searchParams.set('locale', opts.locale);
    }

    const reqHeaders = new Headers(opts.headers);
    if (!reqHeaders.has('x-request-id')) {
      reqHeaders.set('x-request-id', crypto.randomUUID());
    }
    if (MUTATING_METHODS.has(upperMethod) && !opts.omitIdempotencyKey) {
      const explicitKey = opts.idempotencyKey ?? reqHeaders.get('idempotency-key');
      reqHeaders.set('idempotency-key', explicitKey ?? generateIdempotencyKey('e2e'));
    }

    const bodyString =
      opts.body !== undefined && upperMethod !== 'GET' && upperMethod !== 'HEAD'
        ? typeof opts.body === 'string'
          ? opts.body
          : JSON.stringify(opts.body)
        : undefined;
    if (bodyString !== undefined && !reqHeaders.has('content-type')) {
      reqHeaders.set('content-type', 'application/json');
    }

    const collectedCookies: Record<string, string> = {};
    const maxHops = opts.followRedirects ? 10 : 0;
    let activeMethod = upperMethod;
    let activeBody = bodyString;

    for (let hop = 0; hop <= maxHops; hop += 1) {
      const hopHeaders = new Headers(reqHeaders);
      const cookieHeader = buildCookieHeader(
        cookieJar,
        currentUrl.origin,
        currentUrl.pathname,
        opts.cookies
      );
      if (cookieHeader) {
        hopHeaders.set('cookie', cookieHeader);
      } else {
        hopHeaders.delete('cookie');
      }

      const nextRequestInit: ConstructorParameters<typeof NextRequest>[1] = {
        method: activeMethod,
        headers: hopHeaders
      };
      if (activeBody !== undefined && activeMethod !== 'GET' && activeMethod !== 'HEAD') {
        nextRequestInit.body = activeBody;
      }

      let effectiveUrl = currentUrl;
      let effectiveHeaders = hopHeaders;
      const middlewareSetCookies: string[] = [];

      // 1. Run middleware.ts if present
      const mwGlobs = app === 'web' ? webMiddlewareModules : adminMiddlewareModules;
      const mwEntries = Object.entries(mwGlobs);
      if (mwEntries.length > 0) {
        const [mwPath, mwLoader] = mwEntries[0]!;
        const mwMod = await loadCachedModule(
          normalizeGlobKey(mwPath),
          mwLoader as () => Promise<Record<string, unknown>>
        );
        const mwFn = (mwMod.middleware ?? mwMod.default) as
          | ((req: NextRequest) => Promise<Response> | Response)
          | undefined;
        const mwConfig = mwMod.config as { matcher?: unknown } | undefined;

        if (
          typeof mwFn === 'function' &&
          matchesMiddlewareConfig(effectiveUrl.pathname, mwConfig?.matcher)
        ) {
          const mwReq = new NextRequest(effectiveUrl.toString(), nextRequestInit);
          const mwRes = await mwFn(mwReq);
          middlewareSetCookies.push(...parseSetCookieStrings(mwRes.headers));
          Object.assign(
            collectedCookies,
            applySetCookiesToJar(middlewareSetCookies, cookieJar, effectiveUrl.origin)
          );

          const isNext = mwRes.headers.has('x-middleware-next');
          const rewriteTarget = mwRes.headers.get('x-middleware-rewrite');

          if (!isNext && !rewriteTarget) {
            const finalHeaders = new Headers(mwRes.headers);
            await applyNextConfigHeaders(app, effectiveUrl.pathname, finalHeaders);
            const location = finalHeaders.get('location');
            if (
              opts.followRedirects &&
              mwRes.status >= 300 &&
              mwRes.status < 400 &&
              location &&
              hop < maxHops
            ) {
              currentUrl = new URL(location, currentUrl);
              const transitioned = applyRedirectTransition(
                mwRes.status,
                activeMethod,
                activeBody
              );
              activeMethod = transitioned.method;
              activeBody = transitioned.body;
              continue;
            }
            const rawBody = await mwRes.text();
            return {
              status: mwRes.status,
              headers: finalHeaders,
              rawBody,
              cookies: collectedCookies
            };
          }

          // Apply middleware header overrides
          const overrideList = mwRes.headers.get('x-middleware-override-headers');
          if (overrideList) {
            const updatedHeaders = new Headers(effectiveHeaders);
            for (const name of overrideList.split(',').map((s) => s.trim()).filter(Boolean)) {
              const overriddenVal = mwRes.headers.get(`x-middleware-request-${name}`);
              if (overriddenVal !== null) {
                updatedHeaders.set(name, overriddenVal);
              }
            }
            effectiveHeaders = updatedHeaders;
          }

          if (rewriteTarget) {
            effectiveUrl = new URL(rewriteTarget, effectiveUrl.origin);
          }
        }
      }

      const requestCookiesMap = parseCookieHeaderMap(
        effectiveHeaders.get('cookie') ?? ''
      );
      const responseCookies: ResponseCookieEntry[] = [];

      const finalizeResponse = async (
        status: number,
        resHeaders: Headers,
        rawBody: string
      ): Promise<
        | { redirectTo: string; status: number }
        | { status: number; headers: Headers; rawBody: string; cookies: Record<string, string> }
      > => {
        for (const sc of middlewareSetCookies) {
          resHeaders.append('set-cookie', sc);
        }
        for (const rc of responseCookies) {
          resHeaders.append('set-cookie', formatSetCookieHeader(rc));
        }

        const allSetCookies = parseSetCookieStrings(resHeaders);
        Object.assign(
          collectedCookies,
          applySetCookiesToJar(allSetCookies, cookieJar, effectiveUrl.origin)
        );
        await applyNextConfigHeaders(app, effectiveUrl.pathname, resHeaders);

        const location = resHeaders.get('location');
        if (
          opts.followRedirects &&
          status >= 300 &&
          status < 400 &&
          location &&
          hop < maxHops
        ) {
          return { redirectTo: location, status };
        }
        return {
          status,
          headers: resHeaders,
          rawBody,
          cookies: collectedCookies
        };
      };

      // 2. Special metadata routes on web app
      if (app === 'web' && activeMethod === 'GET') {
        const metadataFiles = Object.entries(webMetadataRouteModules);
        if (effectiveUrl.pathname === '/sitemap.xml') {
          const found = metadataFiles.find(([k]) => normalizeGlobKey(k).endsWith('/sitemap.ts') || normalizeGlobKey(k).endsWith('/sitemap.js'));
          if (found) {
            const mod = await loadCachedModule(normalizeGlobKey(found[0]), found[1] as () => Promise<Record<string, unknown>>);
            const fn = mod.default as () => Promise<unknown> | unknown;
            const entries = await fn();
            const xml = serializeSitemapXml(entries as Parameters<typeof serializeSitemapXml>[0]);
            const headers = new Headers({ 'content-type': 'application/xml; charset=utf-8' });
            const finalized = await finalizeResponse(200, headers, xml);
            if ('redirectTo' in finalized) {
              currentUrl = new URL(finalized.redirectTo, currentUrl);
              continue;
            }
            return finalized;
          }
        }
        if (effectiveUrl.pathname === '/manifest.webmanifest') {
          const found = metadataFiles.find(([k]) => normalizeGlobKey(k).endsWith('/manifest.ts') || normalizeGlobKey(k).endsWith('/manifest.js'));
          if (found) {
            const mod = await loadCachedModule(normalizeGlobKey(found[0]), found[1] as () => Promise<Record<string, unknown>>);
            const fn = mod.default as () => Promise<unknown> | unknown;
            const manifestObj = await fn();
            const headers = new Headers({ 'content-type': 'application/manifest+json; charset=utf-8' });
            const finalized = await finalizeResponse(200, headers, JSON.stringify(manifestObj));
            if ('redirectTo' in finalized) {
              currentUrl = new URL(finalized.redirectTo, currentUrl);
              continue;
            }
            return finalized;
          }
        }
        if (effectiveUrl.pathname === '/robots.txt') {
          const found = metadataFiles.find(([k]) => normalizeGlobKey(k).endsWith('/robots.ts') || normalizeGlobKey(k).endsWith('/robots.js'));
          if (found) {
            const mod = await loadCachedModule(normalizeGlobKey(found[0]), found[1] as () => Promise<Record<string, unknown>>);
            const fn = mod.default as () => Promise<unknown> | unknown;
            const robotsObj = await fn();
            const txt = serializeRobotsTxt(robotsObj as Parameters<typeof serializeRobotsTxt>[0]);
            const headers = new Headers({ 'content-type': 'text/plain; charset=utf-8' });
            const finalized = await finalizeResponse(200, headers, txt);
            if ('redirectTo' in finalized) {
              currentUrl = new URL(finalized.redirectTo, currentUrl);
              continue;
            }
            return finalized;
          }
        }
      }

      // 3. Match API Route Handlers
      const routeEntries = buildDiscoveredEntries(
        app === 'web' ? webRouteModules : adminRouteModules,
        app
      );
      const routeMatch = !preferPage
        ? matchUrlToEntries(effectiveUrl.pathname, routeEntries)
        : null;

      if (routeMatch) {
        const mod = await loadCachedModule(routeMatch.entry.filePath, routeMatch.entry.loader);
        const handler = mod[activeMethod] as
          | ((
              req: NextRequest,
              context: { params: Promise<Record<string, string | string[]>> }
            ) => Promise<Response> | Response)
          | undefined;

        if (typeof handler !== 'function') {
          const headers = new Headers({ 'content-type': 'application/json' });
          const finalized = await finalizeResponse(
            405,
            headers,
            JSON.stringify({ error: { code: 'METHOD_NOT_ALLOWED', message: `Method ${activeMethod} not allowed` } })
          );
          if ('redirectTo' in finalized) {
            currentUrl = new URL(finalized.redirectTo, currentUrl);
            continue;
          }
          return finalized;
        }

        const handlerReq = new NextRequest(effectiveUrl.toString(), {
          method: activeMethod,
          headers: effectiveHeaders,
          ...(activeBody !== undefined && activeMethod !== 'GET' && activeMethod !== 'HEAD'
            ? { body: activeBody }
            : {})
        });

        const res = await runWithRequestContext(
          {
            url: effectiveUrl,
            pathname: effectiveUrl.pathname,
            params: routeMatch.params,
            headers: effectiveHeaders,
            requestCookies: requestCookiesMap,
            responseCookies
          },
          () => handler(handlerReq, { params: Promise.resolve(routeMatch.params) })
        );

        const resHeaders = new Headers(res.headers);
        const rawBody = await res.text();
        const finalized = await finalizeResponse(res.status, resHeaders, rawBody);
        if ('redirectTo' in finalized) {
          currentUrl = new URL(finalized.redirectTo, currentUrl);
          const transitioned = applyRedirectTransition(
            finalized.status,
            activeMethod,
            activeBody
          );
          activeMethod = transitioned.method;
          activeBody = transitioned.body;
          continue;
        }
        return finalized;
      }

      // 4. Match App Router Pages
      const pageEntries = buildDiscoveredEntries(
        app === 'web' ? webPageModules : adminPageModules,
        app
      );
      const pageMatch = matchUrlToEntries(effectiveUrl.pathname, pageEntries);

      if (pageMatch) {
        if (activeMethod !== 'GET' && activeMethod !== 'HEAD') {
          const headers = new Headers({
            'content-type': preferPage ? 'text/html; charset=utf-8' : 'application/json',
            allow: 'GET, HEAD'
          });
          const methodNotAllowedBody = preferPage
            ? '<!DOCTYPE html><html><body><h1>405 Method Not Allowed</h1></body></html>'
            : JSON.stringify({
                error: {
                  code: 'METHOD_NOT_ALLOWED',
                  message: `Method ${activeMethod} not allowed on page ${effectiveUrl.pathname}`
                }
              });
          const finalized = await finalizeResponse(405, headers, methodNotAllowedBody);
          if ('redirectTo' in finalized) {
            currentUrl = new URL(finalized.redirectTo, currentUrl);
            const transitioned = applyRedirectTransition(
              finalized.status,
              activeMethod,
              activeBody
            );
            activeMethod = transitioned.method;
            activeBody = transitioned.body;
            continue;
          }
          return finalized;
        }
        const layoutEntries = buildDiscoveredEntries(
          app === 'web' ? webLayoutModules : adminLayoutModules,
          app
        );
        const ancestorLayouts = collectAncestorLayouts(
          pageMatch.entry.appDirPath,
          layoutEntries
        );

        const searchParamsRecord: Record<string, string | string[] | undefined> = {};
        for (const key of new Set(effectiveUrl.searchParams.keys())) {
          const all = effectiveUrl.searchParams.getAll(key);
          searchParamsRecord[key] = all.length > 1 ? all : all[0];
        }

        const paramsPromise = Promise.resolve(pageMatch.params);
        const searchParamsPromise = Promise.resolve(searchParamsRecord);

        try {
          const html = await runWithRequestContext(
            {
              url: effectiveUrl,
              pathname: effectiveUrl.pathname,
              params: pageMatch.params,
              headers: effectiveHeaders,
              requestCookies: requestCookiesMap,
              responseCookies
            },
            async () => {
              const layoutMods = await Promise.all(
                ancestorLayouts.map((l) => loadCachedModule(l.filePath, l.loader))
              );
              const pageMod = await loadCachedModule(
                pageMatch.entry.filePath,
                pageMatch.entry.loader
              );

              // Collect & merge metadata from parent layouts -> page
              const metaChain: MetadataTree[] = [];
              for (const mod of [...layoutMods, pageMod]) {
                if (mod.metadata && typeof mod.metadata === 'object') {
                  metaChain.push(mod.metadata as MetadataTree);
                }
                if (typeof mod.generateMetadata === 'function') {
                  const gen = await (
                    mod.generateMetadata as (arg: {
                      params: Promise<Record<string, string | string[]>>;
                      searchParams: Promise<Record<string, string | string[] | undefined>>;
                    }) => Promise<MetadataTree>
                  )({ params: paramsPromise, searchParams: searchParamsPromise });
                  if (gen && typeof gen === 'object') {
                    metaChain.push(gen);
                  }
                }
              }

              const PageComponent = pageMod.default as React.ComponentType<{
                params: Promise<Record<string, string | string[]>>;
                searchParams: Promise<Record<string, string | string[] | undefined>>;
              }>;

              let tree: React.ReactElement = React.createElement(PageComponent, {
                params: paramsPromise,
                searchParams: searchParamsPromise
              });

              for (let i = layoutMods.length - 1; i >= 0; i -= 1) {
                const LayoutComponent = layoutMods[i]!.default as React.ComponentType<{
                  children?: React.ReactNode;
                  params: Promise<Record<string, string | string[]>>;
                }>;
                tree = React.createElement(
                  LayoutComponent,
                  { params: paramsPromise },
                  tree
                );
              }

              const renderedHtml = await renderReactStreamToString(tree);
              const headTags = renderMetadataHeadTags(mergeMetadata(metaChain));
              return injectMetadataIntoHtml(renderedHtml, headTags);
            }
          );

          const resHeaders = new Headers({
            'content-type': 'text/html; charset=utf-8'
          });
          const finalized = await finalizeResponse(200, resHeaders, html);
          if ('redirectTo' in finalized) {
            currentUrl = new URL(finalized.redirectTo, currentUrl);
            continue;
          }
          return finalized;
        } catch (err) {
          const nav = parseNextNavigationError(err);
          if (nav?.kind === 'redirect') {
            const resHeaders = new Headers({
              location: nav.location,
              'content-type': 'text/html; charset=utf-8'
            });
            const finalized = await finalizeResponse(nav.status, resHeaders, '');
            if ('redirectTo' in finalized) {
              currentUrl = new URL(finalized.redirectTo, currentUrl);
              continue;
            }
            return finalized;
          }
          if (nav?.kind === 'http_fallback') {
            const resHeaders = new Headers({
              'content-type': 'text/html; charset=utf-8'
            });
            const finalized = await finalizeResponse(
              nav.status,
              resHeaders,
              `<!DOCTYPE html><html><body><h1>HTTP ${nav.status}</h1></body></html>`
            );
            if ('redirectTo' in finalized) {
              currentUrl = new URL(finalized.redirectTo, currentUrl);
              continue;
            }
            return finalized;
          }
          throw err;
        }
      }

      // 5. Fallback 404
      const notFoundHeaders = new Headers({
        'content-type': preferPage ? 'text/html; charset=utf-8' : 'application/json'
      });
      const notFoundBody = preferPage
        ? '<!DOCTYPE html><html><body><h1>404 Not Found</h1></body></html>'
        : JSON.stringify({ error: { code: 'NOT_FOUND', message: `No route matched ${effectiveUrl.pathname}` } });
      const finalized = await finalizeResponse(404, notFoundHeaders, notFoundBody);
      if ('redirectTo' in finalized) {
        currentUrl = new URL(finalized.redirectTo, currentUrl);
        continue;
      }
      return finalized;
    }

    throw new Error(`Too many redirects for ${reqPath}`);
  }

  return {
    mode,
    cookieJar,
    setCookie(name: string, value: string) {
      cookieJar.set(name, value);
    },
    clearCookies() {
      cookieJar.clear();
    },
    async webRequest<T = unknown>(
      method: string,
      reqPath: string,
      opts?: E2ERequestOptions
    ): Promise<E2EResponse<T>> {
      const result =
        mode === 'http'
          ? await executeHttpRequest(baseUrl, method, reqPath, opts)
          : await executeRouteDispatch('web', method, reqPath, opts, false);
      return createE2EResponse<T>(
        result.status,
        result.headers,
        result.rawBody,
        result.cookies
      );
    },
    async adminRequest<T = unknown>(
      method: string,
      reqPath: string,
      opts?: E2ERequestOptions
    ): Promise<E2EResponse<T>> {
      const result =
        mode === 'http'
          ? await executeHttpRequest(adminBaseUrl, method, reqPath, opts)
          : await executeRouteDispatch('admin', method, reqPath, opts, false);
      return createE2EResponse<T>(
        result.status,
        result.headers,
        result.rawBody,
        result.cookies
      );
    },
    async webPage(
      reqPath: string,
      opts?: Omit<E2ERequestOptions, 'body'>
    ): Promise<E2EHtmlResponse> {
      const result =
        mode === 'http'
          ? await executeHttpRequest(baseUrl, 'GET', reqPath, opts)
          : await executeRouteDispatch('web', 'GET', reqPath, opts, true);
      return createE2EHtmlResponse(
        result.status,
        result.headers,
        result.rawBody,
        result.cookies
      );
    },
    async adminPage(
      reqPath: string,
      opts?: Omit<E2ERequestOptions, 'body'>
    ): Promise<E2EHtmlResponse> {
      const result =
        mode === 'http'
          ? await executeHttpRequest(adminBaseUrl, 'GET', reqPath, opts)
          : await executeRouteDispatch('admin', 'GET', reqPath, opts, true);
      return createE2EHtmlResponse(
        result.status,
        result.headers,
        result.rawBody,
        result.cookies
      );
    }
  };
}
