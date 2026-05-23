/**
 * @hamama/ui — Hamama Design System
 * Central barrel export for all design tokens, hooks, and components.
 *
 * Story 1.6: Hamama Design System & AppTheme
 * Story 10.1: Accessibility Settings
 */

// ─── Theme Tokens ───────────────────────────────────────────────────────────
export { AppTheme } from './theme'
export type { AppThemeType } from './theme'
export { lightColors, darkColors } from './theme/colors'
export type { HamamaColorPalette } from './theme/colors'
export { highContrastColors } from './theme/highContrastColors'
export { typography, useTajawalFonts } from './theme/typography'
export type { TextStyleToken } from './theme/typography'
export { spacing } from './theme/spacing'
export type { SpacingKey } from './theme/spacing'

// ─── Accessibility ────────────────────────────────────────────────────────────
export {
  minTouchTarget,
  checkContrastRatio,
  passesWcagAA,
  passesWcagAALarge,
  WCAG,
} from './theme/a11y'
export type { AccessibilityPreferences, ThemeMode } from './theme/accessibility.types'
export {
  DEFAULT_ACCESSIBILITY_PREFERENCES,
  DEFAULT_THEME_MODE,
  ACCESSIBILITY_STORAGE_KEY,
  LARGE_TEXT_SCALE,
} from './theme/accessibility.types'
export { AccessibilityProvider, useAccessibilityPreferences } from './context/AccessibilityContext'
export { ThemeProvider, useHamamaTheme, resolveIsDark } from './context/ThemeContext'

// ─── Hooks ───────────────────────────────────────────────────────────────────
export { useRTL } from './hooks/useRTL'
export { useTablet, TABLET_BREAKPOINT } from './hooks/useTablet'

// ─── Utils ───────────────────────────────────────────────────────────────────
export { calcSunTimes, isDaytime, CAIRO_COORDS } from './utils/sun-times'
export type { SunTimes } from './utils/sun-times'

// ─── A11y Label Helpers ───────────────────────────────────────────────────────
export {
  cartLabel,
  qtyIncreaseLabel,
  qtyDecreaseLabel,
  cartRemoveLabel,
  productItemLabel,
  addToCartLabel,
  orderStatusLabel,
  reorderLabel,
  inventoryToggleHint,
  routeProgressLabel,
  pickupConfirmLabel,
  unavailableItemsAnnouncement,
} from './utils/a11y-labels'

// ─── Components ──────────────────────────────────────────────────────────────
export { SkeletonPlaceholder } from './components/SkeletonPlaceholder'
export { DelightMoment } from './components/DelightMoment'
export { AccessibilitySettingsScreen } from './components/AccessibilitySettingsScreen'
export { TabletDialog, TABLET_DIALOG_MAX_WIDTH } from './components/TabletDialog'
export { EmptyStateScreen } from './components/EmptyStateScreen'
export type { EmptyStateVariant, EmptyStateScreenProps } from './components/EmptyStateScreen'

