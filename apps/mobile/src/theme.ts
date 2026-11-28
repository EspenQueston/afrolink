/**
 * AfroLink mobile theme. Five brand colours only (+ functional red for errors):
 * Forest Emerald, Saffron Gold, Forest Ink, White, Warm Sand. Everything else is a tint of these.
 */
export const colors = {
  emerald: '#064E3B',
  emeraldDeep: '#053F30',
  emeraldIcon: '#084133',
  gold: '#F59E0B',
  goldText: '#B45309',
  ink: '#0B1F17',
  white: '#FFFFFF',
  sand: '#F7F2E3',
  line: '#E8E0C9',
  textSecondary: '#4B5B53',
  textMuted: '#5F6E66',
  placeholder: '#8E9A93',
  emeraldSoft: 'rgba(6,78,59,0.08)',
  goldSoft: 'rgba(245,158,11,0.14)',
  alert: '#B91C1C'
} as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;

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
