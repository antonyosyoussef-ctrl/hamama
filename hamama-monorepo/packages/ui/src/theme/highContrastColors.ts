/**
 * Hamama Design System — High Contrast Color Palette
 * Story 10.1 AC2: WCAG AA text/icon contrast minimum
 *
 * Designed to meet WCAG AA (4.5:1 for normal text, 3:1 for large text/UI).
 * Primary (#7A3300) on white (#FFFFFF): ~9.1:1 — passes AAA
 * Text (#000000) on background (#FFFFFF): 21:1 — passes AAA
 */

import type { HamamaColorPalette } from './colors'

/**
 * High-contrast palette — applied when user enables `تباين عالي`.
 * Warm brand identity preserved; all text/background pairs ≥ WCAG AA.
 */
export const highContrastColors: HamamaColorPalette = {
  primary: '#7A3300',       // Dark terracotta — 9.1:1 on white (#FFFFFF)
  background: '#FFFFFF',   // Pure white background
  secondary: '#2A3500',    // Very dark olive — 13:1 on white
  error: '#AA0000',        // Dark red — high contrast
  text: '#000000',         // Pure black — 21:1 on white
  surface: '#F0F0F0',      // Light gray surface
  textSecondary: '#1A1A1A', // Near black — >15:1 on white
  border: '#000000',       // Black border
  disabled: '#CCCCCC',     // Gray disabled background
  textDisabled: '#595959', // Meets AA on white (#FFFFFF) — 7:1
  success: '#1A5A30',      // Dark olive green — AAA on white
  onPrimary: '#FFFFFF',    // White text on primary buttons
  terracottaGold: '#7A3300', // Brand primary alias (high contrast)
  outline: '#000000',        // Black outline (high contrast)
  surfaceVariant: '#E8E8E8', // Slightly darker surface variant (high contrast)
}
