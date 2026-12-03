import { describe, expect, it } from 'vitest';
import {
  parseThemePreference,
  resolveThemePreference,
  THEME_COOKIE_NAME,
  THEME_INIT_SCRIPT
} from './theme';

describe('theme preference utilities', () => {
  it('defaults unknown or missing values to system', () => {
    expect(parseThemePreference(undefined)).toBe('system');
    expect(parseThemePreference(null)).toBe('system');
    expect(parseThemePreference('')).toBe('system');
    expect(parseThemePreference('sepia')).toBe('system');
  });

  it('accepts explicit light, dark, and system values', () => {
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('system')).toBe('system');
  });

  it('resolves system preference dynamically from OS color scheme', () => {
    expect(resolveThemePreference('system', true)).toBe('dark');
    expect(resolveThemePreference('system', false)).toBe('light');
    expect(resolveThemePreference('dark', false)).toBe('dark');
    expect(resolveThemePreference('light', true)).toBe('light');
  });

  it('ships a valid synchronous pre-paint init script referencing the theme cookie', () => {
    expect(THEME_INIT_SCRIPT).toContain(THEME_COOKIE_NAME);
    expect(THEME_INIT_SCRIPT).toContain('prefers-color-scheme: dark');
  });
});
