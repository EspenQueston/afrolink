'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { LiveDistanceBadge } from '@/components/live-distance-badge';

type PublicLocale = 'fr' | 'en';

function ChevronIcon({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden="true"
    >
      {direction === 'left' ? (
        <path d="M15 18l-6-6 6-6" />
      ) : (
        <path d="M9 18l6-6-6-6" />
      )}
    </svg>
  );
}

export type GuangdongHubItem = {
  code: string;
  name: string;
  zhName: string;
  specialty: string;
  marketCount: number;
  imageUrl: string;
  href: string;
  center: { lat: number; lng: number };
};

type GuangdongHubsCarouselProps = {
  locale: PublicLocale;
  title: string;
  citiesBadge: string;
  marketsLabel: string;
  hubs: GuangdongHubItem[];
};

const AUTO_SCROLL_PX_PER_SEC = 28;
const MANUAL_STEP_PX = 248;

export function GuangdongHubsCarousel({
  locale,
  title,
  citiesBadge,
  marketsLabel,
  hubs
}: GuangdongHubsCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const pausedUntilRef = useRef<number>(0);
  const hoveringRef = useRef<boolean>(false);
  const touchingRef = useRef<boolean>(false);
  const focusedRef = useRef<boolean>(false);
  const [isAutoPaused, setIsAutoPaused] = useState(false);

  const isEn = locale === 'en';
  const prevLabel = isEn ? 'Scroll cities left' : 'Défiler les villes vers la gauche';
  const nextLabel = isEn ? 'Scroll cities right' : 'Défiler les villes vers la droite';

  // Duplicate list once so horizontal scrolling wraps seamlessly in both directions
  const loopHubs = [...hubs, ...hubs];

  const pauseBriefly = useCallback((ms = 3200) => {
    pausedUntilRef.current = performance.now() + ms;
  }, []);

  const scrollByStep = useCallback(
    (direction: -1 | 1) => {
      const track = trackRef.current;
      if (!track) return;
      pauseBriefly(3600);

      const half = track.scrollWidth / 2;
      if (half > 0) {
        if (direction === -1 && track.scrollLeft <= MANUAL_STEP_PX) {
          track.scrollLeft += half;
        } else if (direction === 1 && track.scrollLeft >= half) {
          track.scrollLeft -= half;
        }
      }

      track.scrollBy({
        left: direction * MANUAL_STEP_PX,
        behavior: 'smooth'
      });
    },
    [pauseBriefly]
  );

  useEffect(() => {
    const track = trackRef.current;
    if (!track || hubs.length === 0) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0;
    let lastTime = performance.now();
    let carry = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const blocked =
        hoveringRef.current ||
        touchingRef.current ||
        focusedRef.current ||
        now < pausedUntilRef.current;

      if (!blocked) {
        const half = track.scrollWidth / 2;
        if (half > track.clientWidth * 0.5) {
          const speed = reduced.matches ? 18 : AUTO_SCROLL_PX_PER_SEC;
          carry += speed * dt;
          if (carry >= 1) {
            const delta = Math.floor(carry);
            carry -= delta;
            track.scrollLeft += delta;
            if (track.scrollLeft >= half) {
              track.scrollLeft -= half;
            }
          }
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
    };
  }, [hubs.length]);

  const handleTrackScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    const half = track.scrollWidth / 2;
    if (half <= 0) return;
    if (track.scrollLeft >= half + 2) {
      track.scrollLeft -= half;
    }
  };

  return (
    <section
      className="bg-[#F3F5EE] dark:bg-[#0A1A14]"
      aria-label={title}
    >
      <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 md:py-9">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white md:text-2xl">
              {title}
            </h2>
            <span className="rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[10px] font-extrabold text-[#F59E0B] md:text-[11px]">
              {citiesBadge}
            </span>
          </div>

          {/* Subtle Left / Right manual scroll arrows */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollByStep(-1)}
              aria-label={prevLabel}
              title={prevLabel}
              data-no-liquid="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E7DC] bg-white/90 text-[#064E3B] shadow-sm transition hover:border-[#064E3B] hover:bg-[#064E3B] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B] active:scale-95 dark:border-[#223D32] dark:bg-[#12271F]/90 dark:text-[#F3F5EE] dark:hover:border-[#F59E0B] dark:hover:bg-[#064E3B] dark:hover:text-[#F59E0B]"
            >
              <ChevronIcon direction="left" />
            </button>
            <button
              type="button"
              onClick={() => scrollByStep(1)}
              aria-label={nextLabel}
              title={nextLabel}
              data-no-liquid="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E7DC] bg-white/90 text-[#064E3B] shadow-sm transition hover:border-[#064E3B] hover:bg-[#064E3B] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B] active:scale-95 dark:border-[#223D32] dark:bg-[#12271F]/90 dark:text-[#F3F5EE] dark:hover:border-[#F59E0B] dark:hover:bg-[#064E3B] dark:hover:text-[#F59E0B]"
            >
              <ChevronIcon direction="right" />
            </button>
          </div>
        </div>

        <div
          className="group/hubs relative mt-3.5 md:mt-5"
          onMouseEnter={() => {
            hoveringRef.current = true;
            setIsAutoPaused(true);
          }}
          onMouseLeave={() => {
            hoveringRef.current = false;
            setIsAutoPaused(false);
          }}
          onFocusCapture={() => {
            focusedRef.current = true;
            setIsAutoPaused(true);
          }}
          onBlurCapture={() => {
            focusedRef.current = false;
            setIsAutoPaused(false);
          }}
        >
          {/* Subtle edge fade masks */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-[#F3F5EE] to-transparent dark:from-[#0A1A14] md:w-10"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-[#F3F5EE] to-transparent dark:from-[#0A1A14] md:w-10"
          />

          {/* Subtle floating side arrows on wider screens */}
          <button
            type="button"
            onClick={() => scrollByStep(-1)}
            aria-label={prevLabel}
            tabIndex={-1}
            data-no-liquid="true"
            className="absolute left-2 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#E2E7DC]/90 bg-white/85 text-[#064E3B] opacity-0 shadow-md backdrop-blur-sm transition duration-200 hover:bg-[#064E3B] hover:text-white group-hover/hubs:opacity-95 dark:border-[#223D32] dark:bg-[#0B1F17]/85 dark:text-[#F3F5EE] dark:hover:bg-[#064E3B] dark:hover:text-[#F59E0B] md:inline-flex"
          >
            <ChevronIcon direction="left" />
          </button>
          <button
            type="button"
            onClick={() => scrollByStep(1)}
            aria-label={nextLabel}
            tabIndex={-1}
            data-no-liquid="true"
            className="absolute right-2 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#E2E7DC]/90 bg-white/85 text-[#064E3B] opacity-0 shadow-md backdrop-blur-sm transition duration-200 hover:bg-[#064E3B] hover:text-white group-hover/hubs:opacity-95 dark:border-[#223D32] dark:bg-[#0B1F17]/85 dark:text-[#F3F5EE] dark:hover:bg-[#064E3B] dark:hover:text-[#F59E0B] md:inline-flex"
          >
            <ChevronIcon direction="right" />
          </button>

          <div
            ref={trackRef}
            data-hubs-track="true"
            data-auto-paused={isAutoPaused ? 'true' : 'false'}
            onScroll={handleTrackScroll}
            onTouchStart={() => {
              touchingRef.current = true;
              pauseBriefly(3200);
            }}
            onTouchEnd={() => {
              touchingRef.current = false;
              pauseBriefly(2600);
            }}
            onWheel={() => pauseBriefly(2400)}
            className="no-scrollbar flex gap-3 overflow-x-auto pb-1.5 md:gap-4"
          >
            {loopHubs.map((city, idx) => {
              const isClone = idx >= hubs.length;
              return (
                <Link
                  key={`${city.code}-${idx}`}
                  href={city.href}
                  aria-hidden={isClone || undefined}
                  tabIndex={isClone ? -1 : undefined}
                  data-deal-card="true"
                  data-deal-carousel="true"
                  className="afl-card-interactive group relative w-[224px] shrink-0 overflow-hidden rounded-2xl border border-[#E2E7DC] bg-[#0B1F17] dark:border-[#223D32] md:w-[258px]"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={city.imageUrl}
                      alt={city.name}
                      loading={idx < 4 ? 'eager' : 'lazy'}
                      className="h-full w-full object-cover opacity-80 transition duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F17] via-[#0B1F17]/35 to-transparent" />
                  <span className="absolute right-2.5 top-2.5 rounded-full bg-[#064E3B]/90 px-2 py-0.5 text-[10px] font-extrabold text-[#F59E0B] backdrop-blur-sm">
                    {city.marketCount} {marketsLabel}
                  </span>
                  <div className="absolute left-2.5 top-2.5">
                    <LiveDistanceBadge coords={city.center} locale={locale} />
                  </div>
                  <div className="absolute inset-x-3 bottom-2.5 text-white">
                    <p className="truncate text-sm font-black tracking-tight">
                      {city.name}{' '}
                      <span className="text-xs font-semibold text-[#F59E0B]">{city.zhName}</span>
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-white/80">
                      {city.specialty}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
