'use client';

import { useEffect } from 'react';

const BUTTON_SELECTOR = [
  'button:not(:disabled):not([data-no-liquid])',
  '[role="button"]:not([aria-disabled="true"]):not([data-no-liquid])',
  'a[class*="bg-[#064E3B]"]:not([data-no-liquid])',
  'a[class*="bg-[#F59E0B]"]:not([data-no-liquid])',
  'a[class*="bg-emerald-"]:not([data-no-liquid])',
  'a[class*="bg-[#0B1F17]"]:not([data-no-liquid])',
  'a[class*="rounded-xl"][class*="border"]:not([data-no-liquid])',
  'a[class*="rounded-lg"][class*="border"]:not([data-no-liquid])',
  'a[class*="rounded-full"][class*="border"]:not([data-no-liquid])',
  'a[data-afl-btn]:not([data-no-liquid])'
].join(', ');

/**
 * Global Liquid-Metal button enhancer mounted once in LocaleLayout.
 * Adds pointer-tracking metallic sheen, 300ms click speed-surge, and exact
 * click-origin radial ripples to every interactive button/CTA across AfroLink
 * while strictly preserving AfroLink's 5-color brand palette and zero WebGL overhead.
 */
export function LiquidMetalEnhancer() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const findTarget = (node: EventTarget | null): HTMLElement | null => {
      if (!(node instanceof Element)) return null;
      const match = node.closest(BUTTON_SELECTOR);
      if (!(match instanceof HTMLElement)) return null;
      // Skip invisible or huge card-sized buttons (like full album photo tiles)
      const rect = match.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20 || rect.height > 120) return null;
      return match;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const btn = findTarget(e.target);
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
      btn.style.setProperty('--lm-x', `${xPct.toFixed(1)}%`);
      btn.style.setProperty('--lm-y', `${yPct.toFixed(1)}%`);
    };

    const handlePointerDown = (e: PointerEvent) => {
      const btn = findTarget(e.target);
      if (!btn) return;

      const rect = btn.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      // 300ms liquid-metal rim speed surge (mirrors shaderMount.setSpeed(2.4) -> reset)
      btn.setAttribute('data-lm-surge', 'true');
      window.setTimeout(() => {
        btn.removeAttribute('data-lm-surge');
      }, 320);

      // Click-origin radial liquid ripple
      const ripple = document.createElement('span');
      ripple.className = 'afl-lm-ripple';
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;
      const size = Math.max(24, Math.min(48, Math.max(rect.width, rect.height) * 0.45));
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.setAttribute('aria-hidden', 'true');

      btn.appendChild(ripple);
      window.setTimeout(() => {
        ripple.remove();
      }, 620);
    };

    document.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerdown', handlePointerDown, { passive: true });

    return () => {
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  return null;
}
