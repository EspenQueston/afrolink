import { useColorScheme } from 'react-native';
import { resolveThemePreference, type ResolvedTheme, type ThemePreference } from '@afrolink/config';
import { useMobileUiStore } from './store/ui-store';

/**
 * AfroLink mobile theme (Light + Dark Forest Night + System auto-sync).
 * Five brand colours only (+ functional red for errors):
 * Forest Emerald, Saffron Gold, Forest Ink, White / Forest Night, Sage Sand / Pine Slate.
 */
export const colors = {
  emerald: '#064E3B',
  emeraldDeep: '#053F30',
  emeraldIcon: '#084133',
  gold: '#F59E0B',
  goldText: '#B45309',
  ink: '#0B1F17',
  white: '#FFFFFF',
  sand: '#F3F5EE',
  line: '#E2E7DC',
  textSecondary: '#4B5B53',
  textMuted: '#5F6E66',
  placeholder: '#8E9A93',
  emeraldSoft: 'rgba(6,78,59,0.08)',
  goldSoft: 'rgba(245,158,11,0.14)',
  alert: '#B91C1C'
} as const;

export const darkColors = {
  emerald: '#10B981',
  emeraldDeep: '#064E3B',
  emeraldIcon: '#064E3B',
  gold: '#F59E0B',
  goldText: '#FBBF24',
  ink: '#F3F6F1',
  white: '#12271F',
  sand: '#07140F',
  line: '#223D32',
  textSecondary: '#C2D1C9',
  textMuted: '#8FA49A',
  placeholder: '#7C9489',
  emeraldSoft: 'rgba(16,185,129,0.16)',
  goldSoft: 'rgba(245,158,11,0.18)',
  alert: '#F87171'
} as const;

export type ThemeColors = {
  [K in keyof typeof colors]: string;
};

export function useAppTheme(): {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  isDark: boolean;
  colors: ThemeColors;
  setPreference: (pref: ThemePreference) => void;
} {
  const systemScheme = useColorScheme();
  const preference = useMobileUiStore((s) => s.themePreference);
  const setPreference = useMobileUiStore((s) => s.setThemePreference);
  const resolved = resolveThemePreference(preference, systemScheme === 'dark');
  const isDark = resolved === 'dark';

  return {
    preference,
    resolved,
    isDark,
    colors: isDark ? darkColors : colors,
    setPreference
  };
}

export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;

export const spacing = { screenX: 10, cardPad: 12, cardGap: 10 } as const;

export const shadow = {
  card: {
    shadowColor: '#0B1F17',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3
  },
  float: {
    shadowColor: '#064E3B',
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8
  }
} as const;

export const type = {
  hero: { fontSize: 28, fontWeight: '800' as const, letterSpacing: -0.5, color: colors.ink },
  title: { fontSize: 20, fontWeight: '800' as const, letterSpacing: -0.3, color: colors.ink },
  section: { fontSize: 17, fontWeight: '800' as const, color: colors.ink },
  body: { fontSize: 15, color: colors.textSecondary },
  small: { fontSize: 13, color: colors.textMuted },
  label: { fontSize: 13, fontWeight: '700' as const, color: '#34443C' }
} as const;

export const tactile = {
  cardPressed: { opacity: 0.95, transform: [{ scale: 0.985 }] },
  buttonPressed: { opacity: 0.94, transform: [{ scale: 0.97 }] }
} as const;
