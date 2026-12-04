'use client';

import React, { useRef, useState } from 'react';

export interface LiquidMetalButtonProps {
  label?: string;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  variant?: 'emerald' | 'gold' | 'surface';
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  className?: string;
  icon?: React.ReactNode;
}

/**
 * Reusable AfroLink 3D Liquid-Metal CTA button honoring the 5-color brand identity
 * (#064E3B Deep Emerald, #F59E0B Gold, #0B1F17 Forest Ink, #FFFFFF White, #F3F5EE Alabaster).
 * Mirrors the 3D perspective layers, hover speed-up, 300ms click speed-surge, pressed inset
 * shadow, and pointer-origin radial ripple without WebGL context limits.
 */
export function LiquidMetalButton({
  label = 'Explorer',
  onClick,
  variant = 'emerald',
  type = 'button',
  disabled = false,
  className = '',
  icon
}: LiquidMetalButtonProps) {
  const [isPressed, setIsPressed] = useState(false);
  const [isSurging, setIsSurging] = useState(false);
  const [ripples, setRipples] = useState<Array<{ x: number; y: number; id: number }>>([]);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const rippleId = useRef(0);

  const surfaceStyles =
    variant === 'gold'
      ? 'bg-gradient-to-b from-[#FBBF24] to-[#F59E0B] text-[#0B1F17]'
      : variant === 'surface'
        ? 'bg-gradient-to-b from-[#FFFFFF] to-[#F3F5EE] text-[#064E3B] dark:from-[#12271F] dark:to-[#0B1F17] dark:text-[#F3F6F1]'
        : 'bg-gradient-to-b from-[#047857] to-[#064E3B] text-white';

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    setIsSurging(true);
    window.setTimeout(() => setIsSurging(false), 300);

    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const id = rippleId.current++;
      setRipples((prev) => [...prev, { x: e.clientX - rect.left, y: e.clientY - rect.top, id }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 620);
    }

    onClick?.(e);
  };

  return (
    <button
      ref={buttonRef}
      type={type}
      disabled={disabled}
      data-no-liquid="true"
      data-lm-surge={isSurging ? 'true' : undefined}
      onClick={handleClick}
      onMouseDown={() => setIsPressed(true)}
      onMouseUp={() => setIsPressed(false)}
      onMouseLeave={() => setIsPressed(false)}
      className={`afl-lm-hero-btn relative inline-flex items-center justify-center overflow-hidden rounded-full p-[2px] font-extrabold transition-all duration-300 disabled:opacity-50 ${className}`}
      style={{
        transform: isPressed ? 'translateY(1px) scale(0.975)' : 'translateY(0) scale(1)',
        transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)'
      }}
    >
      <span
        className={`relative z-10 inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-extrabold sm:text-sm ${surfaceStyles}`}
        style={{
          boxShadow: isPressed
            ? 'inset 0px 2px 4px rgba(11, 31, 23, 0.45), inset 0px 1px 2px rgba(11, 31, 23, 0.3)'
            : 'inset 0px 1px 0px rgba(255, 255, 255, 0.25)'
        }}
      >
        {icon}
        <span>{label}</span>
      </span>

      {ripples.map((r) => (
        <span
          key={r.id}
          aria-hidden="true"
          className="afl-lm-ripple"
          style={{ left: `${r.x}px`, top: `${r.y}px`, width: '28px', height: '28px' }}
        />
      ))}
    </button>
  );
}
