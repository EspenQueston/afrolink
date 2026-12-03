/**
 * Platform-wide theme preference (Web, Back-Office Admin, Mobile).
 * Default is "system" so AfroLink follows the OS appearance automatically
 * until the user picks an explicit override ("light" or "dark").
 */
export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type ResolvedTheme = 'light' | 'dark';

export const THEME_COOKIE_NAME = 'afl_theme';
export const THEME_STORAGE_KEY = 'afl_theme';

export function parseThemePreference(value: string | null | undefined): ThemePreference {
  if (value === 'light' || value === 'dark' || value === 'system') return value;
  return 'system';
}

export function resolveThemePreference(
  preference: ThemePreference,
  systemPrefersDark: boolean
): ResolvedTheme {
  if (preference === 'dark') return 'dark';
  if (preference === 'light') return 'light';
  return systemPrefersDark ? 'dark' : 'light';
}

/**
 * Tiny synchronous pre-paint initializer injected into <head> with the per-request CSP nonce.
 * Prevents any flash of wrong theme when preference is "system" or stored in localStorage.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k='${THEME_STORAGE_KEY}';var m=document.cookie.match(/(?:^|; )afl_theme=(light|dark|system)/);var s=null;try{s=window.localStorage.getItem(k);}catch(e){}var p=(m&&m[1])||(s==='light'||s==='dark'||s==='system'?s:'system');var d=p==='dark'||(p==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.dataset.theme=d?'dark':'light';r.dataset.themePref=p;r.style.colorScheme=d?'dark':'light';}catch(e){}})();`;
