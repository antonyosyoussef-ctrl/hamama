/**
 * Hamama Design System — Accessibility Preference Types
 * Story 10.1: In-App Accessibility Settings Screen
 * Story 10.5: Auto Dark Mode After Sunset
 *
 * Shared type definitions for user-configurable accessibility preferences.
 * Stored locally via AsyncStorage; applies before main screens render (AC5).
 */

/**
 * Theme display mode (Story 10.5 AC3).
 * - 'light'  — always light palette
 * - 'dark'   — always dark palette
 * - 'auto'   — follows sunrise/sunset (Cairo fallback)
 */
export type ThemeMode = 'light' | 'dark' | 'auto'

/** Default theme mode — auto (follows sunset/sunrise) */
export const DEFAULT_THEME_MODE: ThemeMode = 'auto'

/** User-configurable accessibility preferences */
export interface AccessibilityPreferences {
  /** WCAG AA high-contrast theme variant (Story 10.1 AC2) */
  highContrast: boolean
  /** Scale body text larger — multiplier: LARGE_TEXT_SCALE (Story 10.1 AC3) */
  largeText: boolean
  /** Replace Lottie animations with static equivalents (Story 10.1 AC4) */
  reduceMotion: boolean
  /** Theme display mode — light | dark | auto (Story 10.5 AC3) */
  themeMode: ThemeMode
}

/** Default preferences — all off, theme auto (use system defaults) */
export const DEFAULT_ACCESSIBILITY_PREFERENCES: AccessibilityPreferences = {
  highContrast: false,
  largeText: false,
  reduceMotion: false,
  themeMode: 'auto',
}

/** AsyncStorage key for persisting preferences locally (AC5) */
export const ACCESSIBILITY_STORAGE_KEY = '@hamama/accessibility_preferences'

/** Font scale multiplier when largeText is enabled (Story 10.1 AC3) */
export const LARGE_TEXT_SCALE = 1.25
