/**
 * Hamama Design System — Spacing Tokens (8px grid)
 * Source: ux-design-specification.md UX-DR3
 *
 * Base unit: 8px
 * xs: 4  | sm: 8  | md: 16 | lg: 24 | xl: 32 | xxl: 48
 */

export const spacing = {
  /** 4px — micro gaps, icon padding */
  xs: 4,
  /** 8px — tight component padding, icon margins */
  sm: 8,
  /** 16px — standard component padding, card insets */
  md: 16,
  /** 24px — section spacing, card stack gaps */
  lg: 24,
  /** 32px — screen-level padding, large section gaps */
  xl: 32,
  /** 48px — hero spacing, full-width button height */
  xxl: 48,
} as const

export type SpacingKey = keyof typeof spacing
