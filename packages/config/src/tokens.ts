/**
 * AfroLink brand identity tokens (web, admin, mobile). Reference sheet: docs/brand/afrolink-palette.png
 *
 * Five brand colours:
 * 1. Forest Emerald (#064E3B): primary brand colour, verified trust, logo
 * 2. Saffron Gold   (#F59E0B): accent (logo check, highlights, "Sponsorisé"); #D97706 / #B45309 on light backgrounds
 * 3. Forest Ink     (#0B1F17): green-black text and dark frames
 * 4. Pure White     (#FFFFFF): cards and surfaces
 * 5. Sage Sand      (#F3F5EE): soft green-beige surfaces (cards, chips, panels); page body is white; borders #E2E7DC
 * Functional (not a brand colour): Alert Red #B91C1C, errors and destructive actions only.
 *
 * Badges use the "tampon" style: a coloured 2px outline with a check icon for verified levels,
 * solid emerald with a gold check for the highest level, and a dashed gold outline for sponsored
 * placements so sponsoring can never be mistaken for trust.
 */
export interface BadgeVisual {
  bg: string;
  fg: string;
  border: string;
  borderStyle: 'solid' | 'dashed';
  /** Colour of the leading check icon, or null for levels that are not verified. */
  check: string | null;
}

const ink = '#0B1F17';
const emerald = '#064E3B';

export const designTokens = {
  colors: {
    brand: {
      primary: emerald,
      primaryLight: '#047857',
      accent: '#F59E0B',
      accentOnLight: '#D97706',
      accentText: '#B45309',
      accentSoft: '#FEF3C7'
    },
    neutral: {
      bg: '#FFFFFF',
      subtle: '#F3F5EE',
      surface: '#FFFFFF',
      border: '#E2E7DC',
      textPrimary: ink,
      textSecondary: '#4B5B53',
      textMuted: '#5F6E66'
    },
    trust: {
      unclaimed: { bg: '#FFFFFF', fg: '#4B5B53', border: '#D3CDB8', borderStyle: 'solid', check: null },
      claimed: { bg: '#FFFFFF', fg: ink, border: '#4B5B53', borderStyle: 'solid', check: null },
      identity_checked: { bg: '#FFFFFF', fg: emerald, border: emerald, borderStyle: 'solid', check: emerald },
      location_checked: { bg: '#FFFFFF', fg: emerald, border: emerald, borderStyle: 'solid', check: emerald },
      performance_observed: { bg: emerald, fg: '#FFFFFF', border: emerald, borderStyle: 'solid', check: '#F59E0B' },
      expired: { bg: '#FFFFFF', fg: '#B45309', border: '#B45309', borderStyle: 'solid', check: null },
      suspended: { bg: ink, fg: '#FFFFFF', border: ink, borderStyle: 'solid', check: null }
    } satisfies Record<string, BadgeVisual>,
    sponsored: {
      // Dashed gold outline, no fill: visibly different from every trust badge.
      bg: 'transparent',
      fg: '#B45309',
      border: '#B45309',
      borderStyle: 'dashed',
      check: null
    } satisfies BadgeVisual,
    status: {
      success: emerald,
      warning: '#D97706',
      danger: '#B91C1C',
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

export const darkDesignTokens = {
  colors: {
    brand: {
      primary: '#10B981',
      primarySurface: emerald,
      primaryLight: '#34D399',
      accent: '#F59E0B',
      accentBright: '#FBBF24',
      accentSoft: 'rgba(245, 158, 11, 0.16)'
    },
    neutral: {
      bg: '#07140F',
      subtle: '#0D1F18',
      surface: '#12271F',
      surfaceElevated: '#173228',
      border: '#223D32',
      textPrimary: '#F3F6F1',
      textSecondary: '#C2D1C9',
      textMuted: '#8FA49A'
    },
    status: {
      success: '#34D399',
      warning: '#FBBF24',
      danger: '#F87171',
      info: '#34D399'
    }
  }
} as const;

export type TrustVisualKey = keyof typeof designTokens.colors.trust;

/**
 * Tailwind "slate" scale remapped to warm green-greys derived from Forest Ink and Sage Sand,
 * so every slate-* utility in web/admin follows the brand. 500+ meet WCAG AA on white and sand.
 */
export const brandSlateScale = {
  50: '#F9F7EF',
  100: '#F2EFE4',
  200: '#E2E7DC',
  300: '#D3CDB8',
  400: '#8E9A93',
  500: '#5F6E66',
  600: '#4B5B53',
  700: '#34443C',
  800: '#1E2E26',
  900: ink,
  950: '#06130E'
} as const;
