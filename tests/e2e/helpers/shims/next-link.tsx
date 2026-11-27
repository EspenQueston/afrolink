import React from 'react';

interface UrlObjectLike {
  pathname?: string | null;
  query?: Record<string, string | number | boolean | undefined> | null;
  hash?: string | null;
}

export interface NextLinkProps
  extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  href: string | UrlObjectLike;
  prefetch?: boolean | null;
  replace?: boolean;
  scroll?: boolean;
  shallow?: boolean;
  passHref?: boolean;
  legacyBehavior?: boolean;
  locale?: string | false;
}

function resolveHref(href: string | UrlObjectLike): string {
  if (typeof href === 'string') {
    return href;
  }
  const pathname = href.pathname ?? '';
  const searchParams = new URLSearchParams();
  if (href.query) {
    for (const [key, value] of Object.entries(href.query)) {
      if (value !== undefined) {
        searchParams.set(key, String(value));
      }
    }
  }
  const queryString = searchParams.toString();
  const hash = href.hash ? (href.hash.startsWith('#') ? href.hash : `#${href.hash}`) : '';
  return `${pathname}${queryString ? `?${queryString}` : ''}${hash}`;
}

export default function Link({
  href,
  children,
  prefetch: _prefetch,
  replace: _replace,
  scroll: _scroll,
  shallow: _shallow,
  passHref: _passHref,
  legacyBehavior: _legacyBehavior,
  locale: _locale,
  ...rest
}: NextLinkProps) {
  return (
    <a href={resolveHref(href)} {...rest}>
      {children}
    </a>
  );
}
