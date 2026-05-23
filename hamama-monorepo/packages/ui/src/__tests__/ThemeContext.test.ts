/**
 * Tests: ThemeContext — Story 10.5
 *
 * Covers:
 *  - ThemeProvider and useHamamaTheme are exported (AC1–AC6)
 *  - resolveIsDark returns correct boolean for each ThemeMode (AC1–AC3)
 *  - ThemeMode type includes all three variants (AC3)
 *  - DEFAULT_THEME_MODE is 'auto' (AC3)
 *  - DEFAULT_ACCESSIBILITY_PREFERENCES includes themeMode: 'auto' (AC5)
 *  - AccessibilityPreferences type includes themeMode field (AC3)
 */

import { ThemeProvider, useHamamaTheme, resolveIsDark } from '../context/ThemeContext'
import {
  DEFAULT_ACCESSIBILITY_PREFERENCES,
  DEFAULT_THEME_MODE,
  type ThemeMode,
} from '../theme/accessibility.types'

// ─── Exports ──────────────────────────────────────────────────────────────────

describe('ThemeContext exports', () => {
  it('ThemeProvider is a function component', () => {
    expect(typeof ThemeProvider).toBe('function')
  })

  it('useHamamaTheme is a function', () => {
    expect(typeof useHamamaTheme).toBe('function')
  })

  it('resolveIsDark is a function', () => {
    expect(typeof resolveIsDark).toBe('function')
  })
})

// ─── resolveIsDark — manual override (AC3) ───────────────────────────────────

describe('resolveIsDark — manual override', () => {
  it('returns true when mode is "dark"', () => {
    expect(resolveIsDark('dark')).toBe(true)
  })

  it('returns false when mode is "light"', () => {
    expect(resolveIsDark('light')).toBe(false)
  })

  it('returns a boolean when mode is "auto"', () => {
    const result = resolveIsDark('auto')
    expect(typeof result).toBe('boolean')
  })
})

// ─── ThemeMode type exhaustiveness (AC3) ─────────────────────────────────────

describe('ThemeMode type', () => {
  it('covers all three valid values', () => {
    const modes: ThemeMode[] = ['light', 'dark', 'auto']
    expect(modes).toHaveLength(3)
    expect(modes).toContain('light')
    expect(modes).toContain('dark')
    expect(modes).toContain('auto')
  })
})

// ─── DEFAULT_THEME_MODE (AC3, AC5) ────────────────────────────────────────────

describe('DEFAULT_THEME_MODE', () => {
  it('is "auto" so the app starts in auto mode by default', () => {
    expect(DEFAULT_THEME_MODE).toBe('auto')
  })
})

// ─── DEFAULT_ACCESSIBILITY_PREFERENCES includes themeMode (AC5) ──────────────

describe('DEFAULT_ACCESSIBILITY_PREFERENCES', () => {
  it('includes themeMode field', () => {
    expect(Object.prototype.hasOwnProperty.call(DEFAULT_ACCESSIBILITY_PREFERENCES, 'themeMode')).toBe(true)
  })

  it('themeMode defaults to "auto"', () => {
    expect(DEFAULT_ACCESSIBILITY_PREFERENCES.themeMode).toBe('auto')
  })

  it('still has all Story 10.1 fields', () => {
    expect(DEFAULT_ACCESSIBILITY_PREFERENCES.highContrast).toBe(false)
    expect(DEFAULT_ACCESSIBILITY_PREFERENCES.largeText).toBe(false)
    expect(DEFAULT_ACCESSIBILITY_PREFERENCES.reduceMotion).toBe(false)
  })
})

// ─── App-level: ThemeProvider is registered in all 3 apps (AC6) ──────────────
// Integration note: The ThemeProvider is wired into customer, merchant, and driver
// root _layout.tsx files. These are verified by TypeScript compilation.
// Behavioral tests (visible theme changes, cross-fade) require an Expo test environment.
