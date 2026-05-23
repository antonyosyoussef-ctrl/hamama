/**
 * Hamama Design System — Color Tokens
 * Source: ux-design-specification.md UX-DR1
 *
 * Primary: Terracotta Gold #C17D3C
 * Background: Warm Cream #FDF6ED
 * Secondary: Deep Olive #5C6B3A
 * Error: Warm Red #C0392B
 * Text: Warm Dark #2C1810
 * Surface: Light Amber #FFF3E0
 */

export interface HamamaColorPalette {
  primary: string
  background: string
  secondary: string
  error: string
  text: string
  surface: string
  /** Suitable for secondary/muted text on light backgrounds */
  textSecondary: string
  /** Border / divider color */
  border: string
  /** Disabled state background */
  disabled: string
  /** Disabled text */
  textDisabled: string
  /** Success green */
  success: string
  /** White — for text on colored backgrounds */
  onPrimary: string
  /** Terracotta Gold — brand primary color alias (#C17D3C light) */
  terracottaGold: string
  /** Outline — alias for border, used by Material Design naming */
  outline: string
  /** Surface variant — slightly elevated surface for card/badge backgrounds */
  surfaceVariant: string
}

/** Light palette aligned with Hamama brand identity */
export const lightColors: HamamaColorPalette = {
  primary: '#C17D3C',       // Terracotta Gold
  background: '#FDF6ED',    // Warm Cream
  secondary: '#5C6B3A',     // Deep Olive
  error: '#C0392B',         // Warm Red
  text: '#2C1810',          // Warm Dark
  surface: '#FFF3E0',       // Light Amber
  textSecondary: '#6B4C35', // Muted warm brown
  border: '#E8D5B7',        // Light warm border
  disabled: '#F0E6D3',      // Faded cream
  textDisabled: '#B5957A',  // Muted terracotta
  success: '#3A7C52',       // Olive green
  onPrimary: '#FFFFFF',     // White on primary buttons
  terracottaGold: '#C17D3C', // Brand primary alias
  outline: '#E8D5B7',        // Border alias (Material Design naming)
  surfaceVariant: '#F5EAD8', // Slightly elevated warm surface
}

/**
 * Dark palette — Material 3 tonal shift applied manually for React Native.
 * Backgrounds darken, text and surfaces invert toward warm dark tones.
 */
export const darkColors: HamamaColorPalette = {
  primary: '#D4956B',       // Lighter terracotta for dark mode
  background: '#1C110A',    // Very dark warm brown
  secondary: '#8FAF6A',     // Lighter olive for dark mode
  error: '#E05C4E',         // Lighter warm red
  text: '#F5E8D5',          // Warm cream text on dark
  surface: '#2C1C10',       // Dark amber surface
  textSecondary: '#C8A882', // Muted warm tan
  border: '#3D2415',        // Dark warm border
  disabled: '#2A1A0E',      // Very dark disabled
  textDisabled: '#6B4C35',  // Same as light textSecondary
  success: '#5BA87A',       // Lighter green for dark
  onPrimary: '#1C110A',     // Dark on lighter primary
  terracottaGold: '#D4956B', // Brand primary alias (dark)
  outline: '#3D2415',        // Border alias (Material Design naming, dark)
  surfaceVariant: '#3D2415', // Slightly elevated dark surface
}
