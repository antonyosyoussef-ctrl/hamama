/**
 * Hamama Design System — Accessibility Utilities
 * Source: epics.md AC6, NFR-05.3, UX-DR20
 *
 * - Minimum touch target: 48×48dp (Android) / 44×44pt (iOS) — using 48 unified
 * - WCAG AA: 4.5:1 contrast for normal text, 3:1 for large text / UI components
 * - WCAG AAA: 7:1 contrast ratio (high-contrast mode target)
 */

/** Minimum interactive touch target size in density-independent pixels */
export const minTouchTarget = { width: 48, height: 48 } as const

/**
 * Parse a hex color string to RGB components.
 * Supports both #RRGGBB and #RGB formats.
 */
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const cleaned = hex.replace('#', '')
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned

  const value = parseInt(full, 16)
  return {
    r: (value >> 16) & 0xff,
    g: (value >> 8) & 0xff,
    b: value & 0xff,
  }
}

/**
 * Calculate relative luminance of a color per WCAG 2.1 spec.
 * https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
 */
function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex)
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const srgb = c / 255
    return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4)
  })
  // Luminance formula
  return 0.2126 * (rs as number) + 0.7152 * (gs as number) + 0.0722 * (bs as number)
}

/**
 * Calculate WCAG contrast ratio between two hex colors.
 * Result is in range [1, 21].
 *
 * @param foreground - Hex color of text/foreground element (e.g. '#2C1810' or '#2c1810')
 * @param background - Hex color of background
 * @returns Contrast ratio (e.g., 4.5 for WCAG AA normal text). Returns 1 if either color is invalid.
 */
export function checkContrastRatio(foreground: string, background: string): number {
  // Validate that inputs look like valid hex colors
  const hexPattern = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/
  if (!hexPattern.test(foreground) || !hexPattern.test(background)) {
    return 1 // Minimum ratio — indicates invalid input
  }
  const L1 = relativeLuminance(foreground)
  const L2 = relativeLuminance(background)
  const lighter = Math.max(L1, L2)
  const darker = Math.min(L1, L2)
  return parseFloat(((lighter + 0.05) / (darker + 0.05)).toFixed(2))
}

/** WCAG thresholds */
export const WCAG = {
  /** Normal text AA: 4.5:1 */
  AA_NORMAL: 4.5,
  /** Large text / UI components AA: 3.0:1 */
  AA_LARGE: 3.0,
  /** Normal text AAA: 7.0:1 */
  AAA_NORMAL: 7.0,
} as const

/**
 * Returns true if the contrast ratio meets WCAG AA for normal text.
 */
export function passesWcagAA(foreground: string, background: string): boolean {
  return checkContrastRatio(foreground, background) >= WCAG.AA_NORMAL
}

/**
 * Returns true if the contrast ratio meets WCAG AA for large text / UI components.
 */
export function passesWcagAALarge(foreground: string, background: string): boolean {
  return checkContrastRatio(foreground, background) >= WCAG.AA_LARGE
}
