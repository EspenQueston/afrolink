'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

export type DealCard = {
  /** The card's face. It fills the card, so size type with container units (cqw) if you like. It's drawn twice:
   *  plain, and filled with AfroLink brand light while it flies. Colour it with var(--deal-bg), var(--deal-ink) and
   *  var(--deal-mute) (with your own fallbacks) and the filled copy picks up the light's colours. */
  content: ReactNode;
  /** What screen readers hear for this card. */
  label: string;
};

type CardDealProps = {
  cards: DealCard[];
  /** Grid columns on wider screens. Phones get one, full width, and scroll through it. */
  columns?: number;
  /** Card height as a share of its width. */
  aspect?: number;
  /** Corner radius of the cards, in pixels. */
  radius?: number;
  /** Height of the section, in screens. More is slower. */
  length?: number;
  /** AfroLink brand light tint (#064E3B Deep Emerald by default). */
  tint?: string;
  /** Text colour on a card while it's filled with the light (#FFFFFF Pure White by default). */
  tintInk?: string;
  /** How far the cards curl in flight, in degrees across the card. */
  curl?: number;
  /** Share of the screen kept free above and below the grid. */
  headroom?: number;
  footroom?: number;
  /** Layers inside the pinned screen, under the cards. */
  children?: ReactNode;
  className?: string;
};

const SEG = 24;
const HALF = SEG / 2;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

function Face({ card }: { card: DealCard }) {
  return (
    <>
      <div className="absolute inset-0">{card.content}</div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          ['--deal-bg' as string]: 'var(--tint)',
          ['--deal-ink' as string]: 'var(--tint-ink)',
          ['--deal-mute' as string]: 'color-mix(in srgb, var(--tint-ink) 74%, #F59E0B 26%)',
          maskImage:
            'radial-gradient(circle at 100% 0%, #000 calc(var(--fill, 0) * 165% - 14%), transparent calc(var(--fill, 0) * 165% + 14%))',
          WebkitMaskImage:
            'radial-gradient(circle at 100% 0%, #000 calc(var(--fill, 0) * 165% - 14%), transparent calc(var(--fill, 0) * 165% + 14%))'
        }}
      >
        {card.content}
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(calc(var(--side, 1) * 90deg), transparent 55%, color-mix(in srgb, var(--shade) 42%, transparent))',
          opacity: 'var(--shadow, 0)'
        }}
      />
    </>
  );
}

function Card({ card, radius }: { card: DealCard; radius: number }) {
  const strip = (s: number) => {
    const start = (s / SEG) * 100;
    const end = ((s + 1) / SEG) * 100;
    const mid = (s + 0.5) / SEG;
    return (
      <div
        key={s}
        aria-hidden
        className="absolute inset-0 overflow-hidden"
        style={{
          borderRadius: radius,
          transformOrigin: `${mid * 100}% 50%`,
          transform: `translateZ(calc(var(--curl) * ${(-1.5 * mid * (1 - mid)).toFixed(4)}px)) rotateY(calc(var(--curl) * ${((mid - 0.5) * 0.55).toFixed(4)}deg))`,
          clipPath: `inset(0 ${(100 - end).toFixed(3)}% 0 ${start.toFixed(3)}%)`
        }}
      >
        <Face card={card} />
      </div>
    );
  };

  return (
    <div
      role="group"
      aria-label={card.label}
      className="pointer-events-none absolute left-1/2 top-1/2"
      style={{
        width: 'var(--cw)',
        height: 'var(--ch)',
        marginLeft: 'calc(var(--cw) / -2)',
        marginTop: 'calc(var(--ch) / -2)',
        transformStyle: 'preserve-3d',
        containerType: 'inline-size',
        willChange: 'transform, opacity',
        opacity: 'var(--vis, 0)',
        transform:
          'translate3d(var(--tx, 0px), var(--ty, 0px), 0) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)) rotateZ(var(--rz, 0deg))'
      }}
    >
      <div
        className="absolute inset-0 overflow-hidden"
        style={{
          borderRadius: radius,
          opacity: 'var(--flat, 0)',
          pointerEvents: 'auto'
        }}
      >
        <Face card={card} />
      </div>
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          transformStyle: 'preserve-3d',
          opacity: 'calc(1 - var(--flat, 0))'
        }}
      >
        {Array.from({ length: SEG }, (_, s) => strip(s))}
      </div>
    </div>
  );
}

/**
 * AfroLink-branded CardDeal showcase section: cards curl in 3D from alternating lower corners on scroll,
 * fill with AfroLink Deep Emerald (#064E3B) + Warm Gold (#F59E0B) light from the top-right corner,
 * drain to crisp surfaces upon landing, and glow subtly between card gaps following the pointer.
 */
export function CardDeal({
  cards,
  columns = 3,
  aspect = 0.72,
  radius = 18,
  length = 2.6,
  tint = '#064E3B',
  tintInk = '#FFFFFF',
  curl = 42,
  headroom = 0.08,
  footroom = 0.08,
  children,
  className = ''
}: CardDealProps) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const deck = deckRef.current;
    const glow = glowRef.current;
    if (!section || !stage || !deck || !glow) return;

    const nodes = Array.from(deck.children) as HTMLElement[];
    const n = nodes.length;
    if (!n) return;

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let W = 0;
    let H = 0;
    let mobile = false;
    let cols = columns;
    let cw = 0;
    let ch = 0;
    let gap = 0;
    let colsTop = 0;
    let stackMax = 0;

    let progress = 0;
    let formed = 0;
    let px = 0;
    let py = 0;
    let tx = 0;
    let ty = 0;
    let inside = false;
    let glowOn = 0;
    let raf = 0;

    const layout = () => {
      W = stage.clientWidth;
      H = stage.clientHeight;
      mobile = W < 640;
      cols = mobile ? 1 : Math.min(columns, n);
      const rows = Math.ceil(n / cols);
      gap = mobile ? 12 : Math.round(Math.min(W, H) * 0.018);

      if (mobile) {
        cw = Math.min(W - 32, 360);
        ch = cw * aspect;
        colsTop = H * (headroom + 0.06);
        const total = rows * ch + (rows - 1) * gap;
        stackMax = Math.max(0, total - (H * (1 - footroom) - colsTop));
      } else {
        const availW = W * 0.86 - gap * (cols - 1);
        const availH = H * (1 - headroom - footroom) - gap * (rows - 1);
        cw = Math.min(availW / cols, availH / rows / aspect);
        ch = cw * aspect;
        const gridH = rows * ch + (rows - 1) * gap;
        colsTop = (H - gridH) / 2 + (headroom - footroom) * H * 0.4;
        stackMax = 0;
      }

      stage.style.setProperty('--cw', `${cw}px`);
      stage.style.setProperty('--ch', `${ch}px`);
    };

    const draw = () => {
      const p = progress;
      const pan = mobile ? smooth(clamp((p - 0.52) / 0.42)) * stackMax : 0;
      const rows = Math.ceil(n / cols);
      const gridW = cols * cw + (cols - 1) * gap;
      const left = (W - gridW) / 2;

      let sum = 0;
      for (let i = 0; i < n; i++) {
        const node = nodes[i]!;
        const c = i % cols;
        const r = Math.floor(i / cols);
        const side = mobile ? (i % 2 === 0 ? -1 : 1) : c < cols / 2 ? -1 : 1;

        const gx = left + c * (cw + gap) + cw / 2 - W / 2;
        const gy = colsTop + r * (ch + gap) + ch / 2 - H / 2 - pan;

        if (reduced.matches) {
          node.style.setProperty('--vis', '1');
          node.style.setProperty('--flat', '1');
          node.style.setProperty('--tx', `${gx.toFixed(1)}px`);
          node.style.setProperty('--ty', `${gy.toFixed(1)}px`);
          node.style.setProperty('--rx', '0deg');
          node.style.setProperty('--ry', '0deg');
          node.style.setProperty('--rz', '0deg');
          node.style.setProperty('--curl', '0');
          node.style.setProperty('--fill', '0');
          node.style.setProperty('--shadow', '0');
          node.style.setProperty('--side', String(side));
          sum += 1;
          continue;
        }

        const start = (i / Math.max(1, n)) * 0.46;
        const t = clamp((p - start) / 0.34);
        const e = smooth(t);
        const inv = 1 - e;

        const sx = side * (W * 0.48 + cw * 0.35);
        const sy = H * 0.62 + ch * 0.35;

        const x = sx + (gx - sx) * e;
        const y = sy + (gy - sy) * e - Math.sin(e * Math.PI) * Math.min(H * 0.14, 96);
        const rx = inv * 24;
        const ry = side * inv * -28;
        const rz = side * inv * -14;
        const cAmt = Math.sin(e * Math.PI) * curl * (HALF / 12);

        // Radial top-right emerald light fills in flight and drains a beat after landing
        const drainStart = start + 0.32;
        const drain = clamp((p - drainStart) / 0.22);
        const fill = clamp(e * 1.15 - smooth(drain) * 1.15);

        const flat = t >= 0.995 ? 1 : 0;
        const vis = t > 0.005 ? clamp(t * 6) : 0;

        node.style.setProperty('--vis', vis.toFixed(3));
        node.style.setProperty('--flat', String(flat));
        node.style.setProperty('--tx', `${x.toFixed(1)}px`);
        node.style.setProperty('--ty', `${y.toFixed(1)}px`);
        node.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
        node.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
        node.style.setProperty('--rz', `${rz.toFixed(2)}deg`);
        node.style.setProperty('--curl', cAmt.toFixed(2));
        node.style.setProperty('--fill', fill.toFixed(3));
        node.style.setProperty('--shadow', (Math.sin(e * Math.PI) * 0.85).toFixed(3));
        node.style.setProperty('--side', String(side));
        sum += e;
      }

      formed = sum / n;
      stage.style.setProperty('--p', p.toFixed(4));
      stage.style.setProperty('--form', formed.toFixed(4));
      stage.style.setProperty('--pan', `${pan.toFixed(1)}px`);
    };

    const tick = () => {
      raf = 0;
      const rect = section.getBoundingClientRect();
      const max = Math.max(1, section.offsetHeight - H);
      progress = clamp(-rect.top / max);
      draw();

      const targetGlow = inside && formed > 0.45 ? 1 : 0;
      glowOn += (targetGlow - glowOn) * 0.12;
      px += (tx - px) * 0.14;
      py += (ty - py) * 0.14;

      glow.style.opacity = (glowOn * formed).toFixed(3);
      glow.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;

      if (Math.abs(targetGlow - glowOn) > 0.004 || Math.abs(tx - px) > 0.5 || Math.abs(ty - py) > 0.5) {
        raf = requestAnimationFrame(tick);
      }
    };

    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = stage.getBoundingClientRect();
      tx = e.clientX - r.left - W / 2;
      ty = e.clientY - r.top - H / 2;
      inside = true;
      kick();
    };

    const onLeave = () => {
      inside = false;
      kick();
    };

    const onResize = () => {
      layout();
      kick();
    };

    layout();
    kick();

    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    stage.addEventListener('pointermove', onMove, { passive: true });
    stage.addEventListener('pointerleave', onLeave, { passive: true });
    reduced.addEventListener('change', kick);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', kick);
      window.removeEventListener('resize', onResize);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerleave', onLeave);
      reduced.removeEventListener('change', kick);
    };
  }, [aspect, columns, curl, footroom, headroom, cards.length]);

  const stageStyle = {
    ['--tint' as string]: tint,
    ['--tint-ink' as string]: tintInk,
    ['--shade' as string]: '#0B1F17'
  } as CSSProperties;

  return (
    <section
      ref={sectionRef}
      className={`relative w-full ${className}`}
      style={{ height: `${Math.max(1.2, length) * 100}vh` }}
    >
      <div
        ref={stageRef}
        className="sticky top-0 h-screen w-full overflow-hidden"
        style={{ ...stageStyle, perspective: '1200px' }}
      >
        {children}
        {/* AfroLink Emerald + Gold ambient light glowing through the gaps behind landed cards */}
        <div
          ref={glowRef}
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] -ml-[210px] -mt-[210px] rounded-full opacity-0 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(245,158,11,0.34) 0%, rgba(6,78,59,0.38) 44%, rgba(6,78,59,0) 74%)',
            willChange: 'transform, opacity'
          }}
        />
        <div
          ref={deckRef}
          className="relative h-full w-full"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {cards.map((card, idx) => (
            <Card key={`${card.label}-${idx}`} card={card} radius={radius} />
          ))}
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   Global AfroLink CardDealEnhancer
   Applies AfroLink-branded CardDeal behavior across ALL Web cards (Desktop & Mobile):
   1. 3D dealt-on-the-wind corner flight on scroll (alternating lower corners)
   2. Top-right radial AfroLink Deep Emerald (#064E3B) + Warm Gold (#F59E0B) light sweep
      that fills while flying in and drains cleanly back to top-right upon landing
   3. Directional inner-edge Deep Forest (#0B1F17) curl shading during flight
   4. Pointer-tracking AfroLink ambient light glowing behind gaps between landed cards
   ============================================================================ */

const GLOBAL_CARD_SELECTOR = [
  '[data-deal-card]',
  '.afl-card-interactive',
  'article[class*="rounded-"]',
  '.grid > article',
  '.grid > a[class*="rounded-2xl"]',
  '.grid > a[class*="rounded-3xl"]',
  '.grid > div[class*="rounded-2xl"][class*="border"]',
  '.grid > div[class*="rounded-3xl"][class*="border"]'
].join(', ');

function isEligibleCard(el: Element): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el.hasAttribute('data-no-deal')) return false;
  if (el.closest('[data-no-deal], [role="dialog"], header, nav, footer')) return false;
  // Never enhance a card nested inside another enhanced card
  const parentCard = el.parentElement?.closest('[data-deal-enhanced="true"]');
  if (parentCard) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width < 110 || rect.height < 64) return false;
  // Skip giant full-page layout wrappers
  if (rect.width > window.innerWidth * 0.92 && rect.height > window.innerHeight * 1.15) return false;
  return true;
}

function findCardGrid(card: HTMLElement): HTMLElement | null {
  const explicit = card.closest<HTMLElement>('[data-deal-grid]');
  if (explicit) return explicit;
  let cur: HTMLElement | null = card.parentElement;
  for (let depth = 0; depth < 2 && cur; depth++) {
    const style = window.getComputedStyle(cur);
    if (style.display === 'grid' || style.display === 'inline-grid') {
      return cur;
    }
    cur = cur.parentElement;
  }
  return null;
}

export function CardDealEnhancer() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const seen = new WeakSet<HTMLElement>();
    const trackedGrids = new WeakSet<HTMLElement>();
    let batchCount = 0;
    let batchResetTimer = 0;
    let mobileParity = 0;

    const dealIn = (card: HTMLElement, immediate = false) => {
      const current = card.getAttribute('data-deal-state');
      if (current === 'dealing' || current === 'landed') return;

      if (reducedMotion.matches) {
        card.setAttribute('data-deal-state', 'landed');
        return;
      }

      const staggerIndex = batchCount % 6;
      batchCount += 1;
      window.clearTimeout(batchResetTimer);
      batchResetTimer = window.setTimeout(() => {
        batchCount = 0;
      }, 240);

      const delayMs = immediate ? staggerIndex * 45 : staggerIndex * 65;
      card.style.setProperty('--deal-delay', `${delayMs}ms`);
      card.setAttribute('data-deal-state', 'dealing');

      // After flight + top-right radial light drain completes, lock to clean landed state
      window.setTimeout(() => {
        if (card.isConnected) {
          card.setAttribute('data-deal-state', 'landed');
        }
      }, delayMs + 980);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const card = entry.target as HTMLElement;
          observer.unobserve(card);
          dealIn(card, false);
        }
      },
      {
        threshold: 0.05,
        rootMargin: '0px 0px -18px 0px'
      }
    );

    const registerCard = (card: HTMLElement) => {
      if (seen.has(card)) return;
      if (!isEligibleCard(card)) return;
      seen.add(card);

      // Keep button Liquid-Metal pseudo-elements off outer card containers (buttons inside stay enhanced)
      if (card.tagName === 'A' || card.tagName === 'ARTICLE' || card.tagName === 'DIV') {
        card.setAttribute('data-no-liquid', 'true');
      }

      const rect = card.getBoundingClientRect();
      const isMobile = window.innerWidth < 640;
      const side = isMobile
        ? (mobileParity++ % 2 === 0 ? -1 : 1)
        : rect.left + rect.width / 2 < window.innerWidth / 2
          ? -1
          : 1;

      const inHorizontalScroller = Boolean(
        card.closest('[data-deal-carousel], .overflow-x-auto, [data-hubs-track]')
      );
      if (inHorizontalScroller) {
        card.setAttribute('data-deal-carousel', 'true');
      }

      card.setAttribute('data-deal-enhanced', 'true');
      card.style.setProperty('--deal-side', String(side));

      // Attach parent grid for ambient pointer-tracking emerald/gold glow behind card gaps
      const grid = findCardGrid(card);
      if (grid && !trackedGrids.has(grid)) {
        trackedGrids.add(grid);
        grid.setAttribute('data-deal-grid-active', 'true');
      }

      if (reducedMotion.matches) {
        card.setAttribute('data-deal-state', 'landed');
        return;
      }

      const inViewport = rect.top < window.innerHeight * 0.96 && rect.bottom > 0;
      card.setAttribute('data-deal-state', 'ready');

      if (inViewport) {
        // Deal in visible cards on the next frame so initial viewport shows crisp AfroLink card deal
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            dealIn(card, true);
          });
        });
      } else {
        observer.observe(card);
      }
    };

    const scan = (root: ParentNode = document) => {
      const candidates = root.querySelectorAll(GLOBAL_CARD_SELECTOR);
      candidates.forEach((node) => {
        if (node instanceof HTMLElement) {
          registerCard(node);
        }
      });
    };

    // Initial scan
    scan(document);

    // Watch for dynamically added cards ("Load 50 more", route transitions, filter tabs)
    let scanScheduled = false;
    const mutationObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.addedNodes.length > 0) {
          if (!scanScheduled) {
            scanScheduled = true;
            requestAnimationFrame(() => {
              scanScheduled = false;
              scan(document);
            });
          }
          break;
        }
      }
    });
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    // Pointer-tracking ambient emerald/gold glow behind gaps in card grids & across card surfaces
    let activeGrid: HTMLElement | null = null;
    let activeCard: HTMLElement | null = null;

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const target = e.target;
      if (!(target instanceof Element)) return;

      const card = target.closest<HTMLElement>('[data-deal-enhanced="true"]');
      if (activeCard && activeCard !== card) {
        activeCard.removeAttribute('data-deal-hover');
      }
      activeCard = card;
      if (card) {
        const cr = card.getBoundingClientRect();
        const cx = ((e.clientX - cr.left) / Math.max(1, cr.width)) * 100;
        const cy = ((e.clientY - cr.top) / Math.max(1, cr.height)) * 100;
        card.style.setProperty('--deal-cx', `${clamp(cx, 0, 100).toFixed(1)}%`);
        card.style.setProperty('--deal-cy', `${clamp(cy, 0, 100).toFixed(1)}%`);
        card.setAttribute('data-deal-hover', 'true');
      }

      const grid = target.closest<HTMLElement>('[data-deal-grid-active="true"]');
      if (activeGrid && activeGrid !== grid) {
        activeGrid.removeAttribute('data-deal-glow');
      }
      activeGrid = grid;
      if (grid) {
        const gr = grid.getBoundingClientRect();
        const gx = e.clientX - gr.left;
        const gy = e.clientY - gr.top;
        grid.style.setProperty('--deal-gx', `${gx.toFixed(1)}px`);
        grid.style.setProperty('--deal-gy', `${gy.toFixed(1)}px`);
        grid.setAttribute('data-deal-glow', 'true');
      }
    };

    const handlePointerLeave = () => {
      if (activeGrid) {
        activeGrid.removeAttribute('data-deal-glow');
        activeGrid = null;
      }
      if (activeCard) {
        activeCard.removeAttribute('data-deal-hover');
        activeCard = null;
      }
    };

    let resizeTimer = 0;
    const handleResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => scan(document), 180);
    };

    document.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      observer.disconnect();
      mutationObserver.disconnect();
      window.clearTimeout(batchResetTimer);
      window.clearTimeout(resizeTimer);
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return null;
}
