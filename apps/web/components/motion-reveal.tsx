'use client';

import React, { useEffect, useRef, useState } from 'react';

/**
 * GPU-accelerated scroll-triggered reveal with optional stagger delay.
 * Gracefully degrades to visible when prefers-reduced-motion is enabled.
 */
export function MotionReveal({
  children,
  delayMs = 0,
  className = ''
}: {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: '0px 0px -40px 0px', threshold: 0.06 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-visible={visible ? 'true' : 'false'}
      style={delayMs > 0 ? { transitionDelay: `${Math.min(delayMs, 360)}ms` } : undefined}
      className={`afl-reveal ${className}`}
    >
      {children}
    </div>
  );
}
