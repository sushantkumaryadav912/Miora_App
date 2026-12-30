// Central design tokens — premium Apple iOS light theme.
// Uses Apple system colors, grouped backgrounds, hairline separators and soft shadows.

export const colors = {
  // Backgrounds (iOS grouped background style)
  bg: '#F2F2F7',
  bgElevated: '#FFFFFF',
  surface: '#FFFFFF',
  surface2: '#F2F2F7',
  surface3: '#E9E9EF',

  // Separators / borders (hairline)
  border: '#E5E5EA',
  borderStrong: '#D1D1D6',

  // Text
  text: '#1C1C1E',
  textSecondary: '#6E6E73',
  textTertiary: '#AEAEB2',
  textOnPrimary: '#FFFFFF',

  // System accents
  primary: '#007AFF',
  primaryDark: '#0A6CFF',
  primaryTint: '#EAF3FF',

  blue: '#007AFF',
  green: '#34C759',
  greenTint: '#E7F9ED',
  orange: '#FF9500',
  orangeTint: '#FFF3E0',
  red: '#FF3B30',
  redTint: '#FFECEB',
  purple: '#AF52DE',
  indigo: '#5856D6',
  teal: '#5AC8FA',
  pink: '#FF2D55',
  yellow: '#FFCC00',

  // Fills for icon chips (translucent look approximations)
  fillPrimary: '#EAF3FF',
  fillNeutral: '#F2F2F7',

  white: '#FFFFFF',
  black: '#000000',
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

// 4-step type scale used consistently across the app.
export const fontSize = {
  caption: 12,
  body: 15,
  title: 20,
  display: 40,
} as const;

// Soft, layered iOS-style shadows.
export const shadow = {
  card: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  elevated: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 6,
  },
  primary: {
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 6,
  },
} as const;

export const theme = { colors, radius, spacing, shadow };
export type Theme = typeof theme;
