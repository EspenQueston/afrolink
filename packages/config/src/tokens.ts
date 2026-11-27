/**
 * AfroLink 5-Color Brand Identity Tokens (Web, Admin, Mobile).
 * Palette:
 * 1. Forest Emerald (#064E3B) — Primary brand & verified trust
 * 2. Saffron Gold   (#D97706 / #F59E0B) — Accent CTA, highlight & sponsored
 * 3. Pure White     (#FFFFFF) — Card surfaces
 * 4. Warm Stone     (#F5F6F4 / #E4E7E4) — App canvas & borders
 * 5. Deep Ink       (#0F172A / #525B6B) — Typography & dark frame
 */
export const designTokens = {
  colors: {
    brand: {
      primary: '#064E3B',
      primaryLight: '#047857',
      accent: '#D97706',
      accentSoft: '#FEF3C7'
    },
    neutral: {
      bg: '#F5F6F4',
      surface: '#FFFFFF',
      border: '#E4E7E4',
      textPrimary: '#0F172A',
      textSecondary: '#475569',
      textMuted: '#64748B'
    },
    trust: {
      unclaimed: { bg: '#F5F6F4', fg: '#475569', border: '#E4E7E4' },
      claimed: { bg: '#F5F6F4', fg: '#0F172A', border: '#CBD5E1' },
      identity_checked: { bg: '#ECFDF5', fg: '#065F46', border: '#A7F3D0' },
      location_checked: { bg: '#ECFDF5', fg: '#064E3B', border: '#6EE7B7' },
      performance_observed: { bg: '#064E3B', fg: '#FFFFFF', border: '#064E3B' },
      expired: { bg: '#FEF3C7', fg: '#92400E', border: '#FCD34D' },
      suspended: { bg: '#0F172A', fg: '#F59E0B', border: '#0F172A' }
    },
    sponsored: {
      // Strictly distinct from Emerald verification badges (uses Saffron Gold accent)
      bg: '#FEF3C7',
      fg: '#92400E',
      border: '#FCD34D'
    },
    status: {
      success: '#064E3B',
      warning: '#D97706',
      danger: '#0F172A',
      info: '#047857'
    }
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48
  },
  radii: {
    sm: 6,
    md: 10,
    lg: 16,
    pill: 9999
  },
  touchTargetMinPx: 44
} as const;

export type TrustVisualKey = keyof typeof designTokens.colors.trust;
