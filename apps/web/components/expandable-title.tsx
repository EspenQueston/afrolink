'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface ExpandableTitleProps {
  text: string;
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
  containerClassName?: string;
}

/**
 * Modern expandable heading for PWA / Web.
 * Displays 1-line truncated text by default; whenever text actually overflows (`...`),
 * clicking or tapping anywhere on the title/ellipsis smoothly unfolds the full name inline.
 */
export function ExpandableTitle({
  text,
  as = 'h1',
  className = '',
  containerClassName = ''
}: ExpandableTitleProps) {
  const [expanded, setExpanded] = useState(false);
  const [isTruncated, setIsTruncated] = useState(false);
  const textRef = useRef<HTMLHeadingElement | null>(null);

  const measureOverflow = useCallback(() => {
    const el = textRef.current;
    if (!el) return;
    if (!expanded) {
      setIsTruncated(el.scrollWidth > el.clientWidth + 1);
    }
  }, [expanded]);

  useLayoutEffect(() => {
    measureOverflow();
  }, [text, measureOverflow]);

  useEffect(() => {
    const el = textRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureOverflow());
    ro.observe(el);
    return () => ro.disconnect();
  }, [measureOverflow]);

  const interactive = isTruncated || expanded;
  const HeadingTag = as;

  const handleToggle = () => {
    if (!interactive) return;
    setExpanded((prev) => !prev);
  };

  return (
    <div
      className={`min-w-0 flex-1 ${containerClassName}`}
      onClick={interactive ? handleToggle : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleToggle();
              }
            }
          : undefined
      }
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-expanded={interactive ? expanded : undefined}
      title={interactive && !expanded ? text : undefined}
      style={interactive ? { cursor: 'pointer' } : undefined}
    >
      <div className="flex items-start gap-1.5">
        <HeadingTag
          ref={textRef}
          className={`min-w-0 flex-1 transition-all ${
            expanded ? 'whitespace-normal break-words leading-snug' : 'truncate'
          } ${className}`}
        >
          {text}
        </HeadingTag>
        {interactive ? (
          <span
            aria-hidden="true"
            className={`mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-transform duration-200 ${
              expanded
                ? 'rotate-180 border-[#064E3B]/30 bg-[#ECFDF5] text-[#064E3B] dark:border-[#10B981]/40 dark:bg-emerald-950/70 dark:text-[#34D399]'
                : 'border-[#E2E7DC] bg-[#F3F5EE] text-[#064E3B] dark:border-[#223D32] dark:bg-[#0B1F17] dark:text-[#34D399]'
            }`}
          >
            <svg viewBox="0 0 16 16" fill="none" className="h-3 w-3" stroke="currentColor" strokeWidth="2.2">
              <path d="M4 6.5 8 10.5l4-4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        ) : null}
      </div>
    </div>
  );
}
