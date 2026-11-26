/**
 * Jetons de design partagés Web, Admin et Mobile.
 * Règle métier fondamentale : les indicateurs de confiance (vérification)
 * utilisent une sémantique visuelle distincte des mentions commerciales ("Sponsorisé").
 */
export const designTokens = {
  colors: {
    brand: {
      primary: '#0F4C3A', // Vert profond AfroLink (confiance & ancrage)
      primaryLight: '#1B6E55',
      accent: '#D97706', // Ocre chaud (actions principales)
      accentSoft: '#FEF3C7'
    },
    neutral: {
      bg: '#F8FAFC',
      surface: '#FFFFFF',
      border: '#E2E8F0',
      textPrimary: '#0F172A',
      textSecondary: '#475569',
      textMuted: '#64748B'
    },
    trust: {
      unclaimed: { bg: '#F1F5F9', fg: '#475569', border: '#CBD5E1' },
      claimed: { bg: '#EFF6FF', fg: '#1D4ED8', border: '#BFDBFE' },
      identity_checked: { bg: '#ECFDF5', fg: '#047857', border: '#A7F3D0' },
      location_checked: { bg: '#ECFDF5', fg: '#065F46', border: '#6EE7B7' },
      performance_observed: { bg: '#F0FDF4', fg: '#15803D', border: '#86EFAC' },
      expired: { bg: '#FFFBEB', fg: '#B45309', border: '#FDE68A' },
      suspended: { bg: '#FEF2F2', fg: '#B91C1C', border: '#FECACA' }
    },
    sponsored: {
      // Strictement séparé du vert/bleu de vérification afin d'éviter toute confusion
      bg: '#FAF5FF',
      fg: '#6B21A8',
      border: '#E9D5FF'
    },
    status: {
      success: '#15803D',
      warning: '#B45309',
      danger: '#B91C1C',
      info: '#0369A1'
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
