import { expect } from 'vitest';

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  nbsp: ' '
};

export function decodeHtmlEntities(input: string): string {
  return input.replace(
    /&(?:#([0-9]+)|#[xX]([0-9a-fA-F]+)|([a-zA-Z]+));/g,
    (full, dec?: string, hex?: string, named?: string) => {
      if (dec !== undefined) {
        const codePoint = Number.parseInt(dec, 10);
        if (Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff) {
          return String.fromCodePoint(codePoint);
        }
        return full;
      }
      if (hex !== undefined) {
        const codePoint = Number.parseInt(hex, 16);
        if (Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff) {
          return String.fromCodePoint(codePoint);
        }
        return full;
      }
      if (named !== undefined) {
        const mapped = NAMED_HTML_ENTITIES[named.toLowerCase()];
        if (mapped !== undefined) {
          return mapped;
        }
      }
      return full;
    }
  );
}

function parseTagAttributes(attrFragment: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const sanitizedFragment = attrFragment.replace(/\/\s*$/, '');
  const attrRegex = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(sanitizedFragment)) !== null) {
    const key = match[1]?.toLowerCase();
    const rawVal = match[2] ?? match[3] ?? match[4] ?? '';
    if (key) {
      attrs[key] = decodeHtmlEntities(rawVal);
    }
  }
  return attrs;
}

export function extractHtmlLang(html: string): string | null {
  const match = html.match(/<html\b([^>]*)>/i);
  if (!match) return null;
  const attrs = parseTagAttributes(match[1] ?? '');
  return attrs.lang ?? null;
}

export function extractHreflangs(
  html: string
): Array<{ hreflang: string; href: string }> {
  const results: Array<{ hreflang: string; href: string }> = [];
  const linkRegex = /<link\b([^>]*)\/?>/gi;
  let match: RegExpExecArray | null;

  while ((match = linkRegex.exec(html)) !== null) {
    const attrs = parseTagAttributes(match[1] ?? '');
    const relTokens = (attrs.rel ?? '').toLowerCase().split(/\s+/);
    if (relTokens.includes('alternate') && attrs.hreflang && attrs.href) {
      results.push({ hreflang: attrs.hreflang, href: attrs.href });
    }
  }

  return results;
}

export function extractCanonical(html: string): string | null {
  const linkRegex = /<link\b([^>]*)\/?>/gi;
  let match: RegExpExecArray | null;

  while ((match = linkRegex.exec(html)) !== null) {
    const attrs = parseTagAttributes(match[1] ?? '');
    const relTokens = (attrs.rel ?? '').toLowerCase().split(/\s+/);
    if (relTokens.includes('canonical') && attrs.href) {
      return attrs.href;
    }
  }

  return null;
}

export function extractJsonLd(html: string): Array<Record<string, unknown>> {
  const blocks: Array<Record<string, unknown>> = [];
  const scriptRegex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  while ((match = scriptRegex.exec(html)) !== null) {
    const attrs = parseTagAttributes(match[1] ?? '');
    if (attrs.type?.toLowerCase() !== 'application/ld+json') {
      continue;
    }
    const content = (match[2] ?? '').trim();
    if (!content) continue;
    const parsed = JSON.parse(content) as unknown;
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item === 'object') {
          blocks.push(item as Record<string, unknown>);
        }
      }
    } else if (parsed && typeof parsed === 'object') {
      blocks.push(parsed as Record<string, unknown>);
    }
  }

  return blocks;
}

export interface ExtractedMetaTags {
  title: string | null;
  description: string | null;
  robots: string | null;
  meta: Record<string, string>;
}

export function extractMetaTags(html: string): ExtractedMetaTags {
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeHtmlEntities((titleMatch[1] ?? '').trim()) : null;

  const meta: Record<string, string> = {};
  const metaRegex = /<meta\b([^>]*)\/?>/gi;
  let match: RegExpExecArray | null;

  while ((match = metaRegex.exec(html)) !== null) {
    const attrs = parseTagAttributes(match[1] ?? '');
    const key = attrs.name ?? attrs.property;
    if (key && attrs.content !== undefined) {
      meta[key.toLowerCase()] = attrs.content;
    }
  }

  return {
    title,
    description: meta.description ?? null,
    robots: meta.robots ?? null,
    meta
  };
}

export function assertNoLeakedPii(
  payloadOrHtml: unknown,
  forbiddenStrings: readonly string[]
): void {
  const raw =
    typeof payloadOrHtml === 'string'
      ? payloadOrHtml
      : (JSON.stringify(payloadOrHtml) ?? '');
  const decoded =
    typeof payloadOrHtml === 'string' ? decodeHtmlEntities(raw) : raw;

  const leaked: string[] = [];
  for (const needle of forbiddenStrings) {
    if (!needle) continue;
    if (raw.includes(needle) || decoded.includes(needle)) {
      leaked.push(needle);
    }
  }

  expect(
    leaked,
    `Expected no leaked PII/private values, but found: ${leaked.join(', ')}`
  ).toEqual([]);
}
