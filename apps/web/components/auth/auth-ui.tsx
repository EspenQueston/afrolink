'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { PHONE_COUNTRIES } from '@afrolink/schemas';
import type { AuthDictionary } from '@afrolink/i18n';

const inputBase =
  'block h-12 w-full rounded-xl border bg-[#F7FAF8] px-4 text-[15px] text-[#0B1F17] placeholder:text-[#7A8F85] outline-none transition focus:border-[#064E3B] focus:bg-white focus:ring-4 focus:ring-[#064E3B]/15 dark:bg-[#061711] dark:text-white dark:placeholder:text-[#6B8B7E] dark:focus:border-emerald-400 dark:focus:bg-[#071C15] dark:focus:ring-emerald-400/20';

export function AuthHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-[26px] font-extrabold tracking-tight text-[#0B1F17] dark:text-white">{title}</h1>
      {subtitle ? <p className="mt-1 text-[14px] text-[#526B60] dark:text-emerald-200/70">{subtitle}</p> : null}
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm font-semibold text-[#B91C1C]">
      {message}
    </p>
  );
}

export function FormSuccess({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="status" className="flex items-center gap-1.5 text-sm font-semibold text-[#064E3B]">
      <CheckGlyph className="h-4 w-4" />
      {message}
    </p>
  );
}

export function Field({
  label,
  error,
  children,
  aside
}: {
  label: string;
  error?: string | null;
  children: (id: string, invalid: boolean) => React.ReactNode;
  aside?: React.ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-semibold text-[#233B30] dark:text-emerald-100/90">
          {label}
        </label>
        {aside}
      </div>
      {children(id, Boolean(error))}
      {error ? <p className="mt-1.5 text-[13px] font-medium text-[#B91C1C]">{error}</p> : null}
    </div>
  );
}

export function TextInput({
  id,
  invalid,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { id: string; invalid?: boolean }) {
  return (
    <input
      id={id}
      aria-invalid={invalid || undefined}
      className={`${inputBase} ${invalid ? 'border-[#B91C1C] dark:border-red-400' : 'border-[#D3E2DA] dark:border-emerald-800/70'}`}
      {...props}
    />
  );
}

export function PasswordInput({
  id,
  invalid,
  dict,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { id: string; invalid?: boolean; dict: AuthDictionary }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        aria-invalid={invalid || undefined}
        className={`${inputBase} pr-12 ${invalid ? 'border-[#B91C1C] dark:border-red-400' : 'border-[#D3E2DA] dark:border-emerald-800/70'}`}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? dict.field.hide : dict.field.show}
        className="absolute inset-y-0 right-1 my-1 flex w-10 items-center justify-center rounded-lg text-[#5F6E66] hover:bg-emerald-50 hover:text-[#064E3B] dark:text-emerald-300/75 dark:hover:bg-emerald-900/40 dark:hover:text-emerald-200"
      >
        {visible ? <EyeOffGlyph /> : <EyeGlyph />}
      </button>
    </div>
  );
}

export function passwordChecks(value: string) {
  return {
    length: value.length >= 10,
    upper: /[A-Z]/.test(value),
    lower: /[a-z]/.test(value),
    digit: /\d/.test(value)
  };
}

export function PasswordRules({ value, dict }: { value: string; dict: AuthDictionary }) {
  const checks = passwordChecks(value);
  const score = Object.values(checks).filter(Boolean).length;
  return (
    <div className="mt-2.5">
      <div className="flex gap-1" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
              i < score
                ? score === 4
                  ? 'bg-[#064E3B] dark:bg-emerald-400'
                  : 'bg-[#10B981]'
                : 'bg-[#D3E2DA] dark:bg-emerald-950'
            }`}
          />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {(Object.keys(checks) as Array<keyof typeof checks>).map((k) => (
          <li
            key={k}
            className={`flex items-center gap-1 text-[12px] font-medium transition-colors ${
              checks[k] ? 'text-[#064E3B]' : 'text-[#8E9A93]'
            }`}
          >
            <CheckGlyph className={`h-3.5 w-3.5 transition-opacity ${checks[k] ? 'opacity-100' : 'opacity-40'}`} />
            {dict.rules[k]}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PhoneInput({
  id,
  invalid,
  locale,
  country,
  number,
  onCountry,
  onNumber
}: {
  id: string;
  invalid?: boolean;
  locale: 'fr' | 'en' | 'zh-CN';
  country: string;
  number: string;
  onCountry: (iso: string) => void;
  onNumber: (value: string) => void;
}) {
  const countryLoc: 'fr' | 'en' = locale === 'en' ? 'en' : 'fr';
  const options = useMemo(() => {
    const [china, ...africa] = PHONE_COUNTRIES;
    const sorted = [...africa].sort((a, b) => a[countryLoc].localeCompare(b[countryLoc], countryLoc));
    return [china!, ...sorted];
  }, [countryLoc]);
  const selected = options.find((c) => c.iso === country) ?? options[0]!;
  return (
    <div
      className={`flex h-12 overflow-hidden rounded-xl border bg-[#F7FAF8] transition focus-within:border-[#064E3B] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#064E3B]/15 dark:bg-[#061711] dark:focus-within:border-emerald-400 dark:focus-within:bg-[#071C15] dark:focus-within:ring-emerald-400/20 ${
        invalid ? 'border-[#B91C1C] dark:border-red-400' : 'border-[#D3E2DA] dark:border-emerald-800/70'
      }`}
    >
      <div className="relative flex shrink-0 items-center border-r border-[#D3E2DA] bg-[#EDF5F0] dark:border-emerald-800/70 dark:bg-[#0B261C]">
        <span className="pointer-events-none pl-3 pr-7 text-[15px] font-semibold text-[#0B1F17] dark:text-emerald-100">
          {selected.iso} +{selected.dial}
        </span>
        <ChevronGlyph className="pointer-events-none absolute right-2 h-4 w-4 text-[#5F6E66] dark:text-emerald-300/80" />
        <select
          aria-label={locale === 'en' ? 'Country code' : 'Indicatif pays'}
          value={selected.iso}
          onChange={(e) => onCountry(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        >
          {options.map((c) => (
            <option key={c.iso} value={c.iso}>
              {c[countryLoc]} (+{c.dial})
            </option>
          ))}
        </select>
      </div>
      <input
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        aria-invalid={invalid || undefined}
        value={number}
        onChange={(e) => onNumber(e.target.value.replace(/[^\d\s-]/g, ''))}
        placeholder={selected.iso === 'CN' ? '138 1234 5678' : '77 123 45 67'}
        className="min-w-0 flex-1 bg-transparent px-3.5 text-[15px] text-[#0B1F17] outline-none placeholder:text-[#7A8F85] dark:text-white dark:placeholder:text-[#6B8B7E]"
      />
    </div>
  );
}

/** Six boxes, auto-advance, paste-friendly; calls onComplete when all digits are in. */
export function CodeInput({
  value,
  onChange,
  onComplete,
  invalid,
  autoFocus = true,
  label
}: {
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  invalid?: boolean;
  autoFocus?: boolean;
  label: string;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);

  const setAt = (index: number, digits: string) => {
    const chars = value.padEnd(6, ' ').split('');
    let i = index;
    for (const d of digits) {
      if (i > 5) break;
      chars[i] = d;
      i += 1;
    }
    const next = chars.join('').replace(/\s+$/, '').slice(0, 6);
    onChange(next.replace(/\s/g, ''));
    refs.current[Math.min(i, 5)]?.focus();
    const clean = next.replace(/\s/g, '');
    if (clean.length === 6) onComplete?.(clean);
  };

  return (
    <div role="group" aria-label={label} className="flex justify-between gap-2">
      {Array.from({ length: 6 }).map((_, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`${label} ${i + 1}`}
          maxLength={6}
          value={value[i] ?? ''}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '');
            if (digits) setAt(i, digits);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace') {
              e.preventDefault();
              const chars = value.split('');
              if (chars[i]) {
                chars[i] = '';
                onChange(chars.join(''));
              } else if (i > 0) {
                chars[i - 1] = '';
                onChange(chars.join(''));
                refs.current[i - 1]?.focus();
              }
            } else if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
            else if (e.key === 'ArrowRight' && i < 5) refs.current[i + 1]?.focus();
          }}
          onPaste={(e) => {
            e.preventDefault();
            const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
            if (digits) setAt(0, digits);
          }}
          className={`h-14 w-full min-w-0 rounded-xl border bg-[#F7FAF8] text-center text-xl font-bold text-[#0B1F17] outline-none transition focus:border-[#064E3B] focus:bg-white focus:ring-4 focus:ring-[#064E3B]/15 dark:bg-[#061711] dark:text-white dark:focus:border-emerald-400 dark:focus:ring-emerald-400/20 ${
            invalid
              ? 'border-[#B91C1C] dark:border-red-400'
              : value[i]
                ? 'border-[#064E3B] dark:border-emerald-400'
                : 'border-[#D3E2DA] dark:border-emerald-800/70'
          }`}
        />
      ))}
    </div>
  );
}

export function SubmitButton({
  busy,
  children,
  disabled,
  variant = 'primary',
  type = 'submit',
  onClick
}: {
  busy?: boolean;
  children: React.ReactNode;
  disabled?: boolean;
  variant?: 'primary' | 'ghost';
  type?: 'submit' | 'button';
  onClick?: () => void;
}) {
  const styles =
    variant === 'primary'
      ? 'bg-[#064E3B] text-white shadow-[0_10px_24px_-10px_rgba(6,78,59,0.8)] hover:bg-[#047857] dark:bg-[#059669] dark:hover:bg-[#10B981]'
      : 'border border-[#D3E2DA] bg-white text-[#0B1F17] hover:border-[#064E3B] dark:border-emerald-800 dark:bg-[#071C15] dark:text-emerald-100 dark:hover:border-emerald-400';
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={busy || disabled}
      className={`relative flex h-12 w-full items-center justify-center rounded-xl text-[15px] font-bold transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${styles}`}
    >
      {busy ? <Spinner /> : children}
    </button>
  );
}

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg className={`${className} animate-spin`} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function CheckGlyph({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M3 8.5 6.5 12 13 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MailGlyph({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="3" stroke="currentColor" strokeWidth="1.8" />
      <path d="m4 7 8 6 8-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ShieldGlyph({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="m9 12 2 2 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function EyeGlyph() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function EyeOffGlyph() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M3 3l18 18M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.1 3.9M6.6 6.6C4 8.3 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.3-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function ChevronGlyph({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
