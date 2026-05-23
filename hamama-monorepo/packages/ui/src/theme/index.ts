/**
 * Hamama Design System — AppTheme
 * Central export for all design tokens.
 *
 * Usage:
 *   import { AppTheme } from '@hamama/ui'
 *   const color = AppTheme.colors.primary   // '#C17D3C'
 *   const gap   = AppTheme.spacing.md       // 16
 */

import { lightColors, darkColors } from './colors'
import { typography } from './typography'
import { spacing } from './spacing'
import { minTouchTarget } from './a11y'

export { highContrastColors } from './highContrastColors'
export type { AccessibilityPreferences, ThemeMode } from './accessibility.types'
export {
  DEFAULT_ACCESSIBILITY_PREFERENCES,
  DEFAULT_THEME_MODE,
  ACCESSIBILITY_STORAGE_KEY,
  LARGE_TEXT_SCALE,
} from './accessibility.types'

export const AppTheme = {
  /** Light mode color palette (default) */
  colors: lightColors,

  /** Dark mode color palette */
  dark: {
    colors: darkColors,
  },

  /** Typography scale — sizes, weights, line heights */
  typography,

  /** 8px grid spacing system */
  spacing,

  /** Minimum interactive touch target (48×48dp) */
  minTouchTarget,
} as const

export type AppThemeType = typeof AppTheme
