/**
 * Tests: Accessibility preferences — Story 10.1
 *
 * Covers:
 *  - AccessibilityPreferences types and defaults (AC1–AC4)
 *  - High-contrast palette WCAG AA compliance (AC2)
 *  - LARGE_TEXT_SCALE value (AC3)
 *  - AsyncStorage mock persistence behavior (AC5)
 *  - highContrastColors — text on background passes WCAG AAA (AC2)
 */

import {
  DEFAULT_ACCESSIBILITY_PREFERENCES,
  ACCESSIBILITY_STORAGE_KEY,
  LARGE_TEXT_SCALE,
} from '../theme/accessibility.types'
import { highContrastColors } from '../theme/highContrastColors'
import { checkContrastRatio, passesWcagAA, WCAG } from '../theme/a11y'
import AsyncStorage from '@react-native-async-storage/async-storage'

// ─── Default preferences ──────────────────────────────────────────────────────

describe('DEFAULT_ACCESSIBILITY_PREFERENCES', () => {
  it('has all preferences disabled by default', () => {
    expect(DEFAULT_ACCESSIBILITY_PREFERENCES.highContrast).toBe(false)
    expect(DEFAULT_ACCESSIBILITY_PREFERENCES.largeText).toBe(false)
    expect(DEFAULT_ACCESSIBILITY_PREFERENCES.reduceMotion).toBe(false)
  })

  it('uses the expected AsyncStorage key', () => {
    expect(ACCESSIBILITY_STORAGE_KEY).toBe('@hamama/accessibility_preferences')
  })

  it('LARGE_TEXT_SCALE is 1.25', () => {
    expect(LARGE_TEXT_SCALE).toBe(1.25)
  })
})

// ─── High-contrast colors — WCAG compliance ───────────────────────────────────

describe('highContrastColors — WCAG AA compliance (Story 10.1 AC2)', () => {
  it('text (#000000) on background (#FFFFFF) passes WCAG AAA (≥7:1)', () => {
    const ratio = checkContrastRatio(highContrastColors.text, highContrastColors.background)
    expect(ratio).toBeGreaterThanOrEqual(WCAG.AAA_NORMAL)
  })

  it('text on background passes WCAG AA via helper', () => {
    expect(passesWcagAA(highContrastColors.text, highContrastColors.background)).toBe(true)
  })

  it('primary (#7A3300) on background (#FFFFFF) passes WCAG AA normal text (≥4.5:1)', () => {
    const ratio = checkContrastRatio(highContrastColors.primary, highContrastColors.background)
    expect(ratio).toBeGreaterThanOrEqual(WCAG.AA_NORMAL)
  })

  it('secondary (#2A3500) on background passes WCAG AAA', () => {
    const ratio = checkContrastRatio(highContrastColors.secondary, highContrastColors.background)
    expect(ratio).toBeGreaterThanOrEqual(WCAG.AAA_NORMAL)
  })

  it('textDisabled (#595959) on background passes WCAG AA (≥4.5:1)', () => {
    const ratio = checkContrastRatio(highContrastColors.textDisabled, highContrastColors.background)
    expect(ratio).toBeGreaterThanOrEqual(WCAG.AA_NORMAL)
  })
})

// ─── AsyncStorage mock — persistence behavior (Story 10.1 AC5) ───────────────

describe('AsyncStorage mock — accessibility preferences persistence', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('returns null for unknown key', async () => {
    const result = await AsyncStorage.getItem(ACCESSIBILITY_STORAGE_KEY)
    expect(result).toBeNull()
  })

  it('stores and retrieves serialized preferences', async () => {
    const prefs = { highContrast: true, largeText: false, reduceMotion: true }
    await AsyncStorage.setItem(ACCESSIBILITY_STORAGE_KEY, JSON.stringify(prefs))
    const stored = await AsyncStorage.getItem(ACCESSIBILITY_STORAGE_KEY)
    expect(stored).not.toBeNull()
    const parsed = JSON.parse(stored as string)
    expect(parsed.highContrast).toBe(true)
    expect(parsed.reduceMotion).toBe(true)
  })

  it('setItem is called with correct key', async () => {
    const prefs = { ...DEFAULT_ACCESSIBILITY_PREFERENCES, largeText: true }
    await AsyncStorage.setItem(ACCESSIBILITY_STORAGE_KEY, JSON.stringify(prefs))
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      ACCESSIBILITY_STORAGE_KEY,
      JSON.stringify(prefs),
    )
  })
})

// ─── LARGE_TEXT_SCALE application ────────────────────────────────────────────

describe('LARGE_TEXT_SCALE font size calculation (Story 10.1 AC3)', () => {
  const baseFontSize = 16

  it('scales 16sp body to 20sp with LARGE_TEXT_SCALE', () => {
    const scaled = Math.round(baseFontSize * LARGE_TEXT_SCALE)
    expect(scaled).toBe(20)
  })

  it('scales 28sp heading to 35sp with LARGE_TEXT_SCALE', () => {
    const scaled = Math.round(28 * LARGE_TEXT_SCALE)
    expect(scaled).toBe(35)
  })

  it('default scale (1.0) does not change font size', () => {
    const defaultScale = 1.0
    expect(Math.round(baseFontSize * defaultScale)).toBe(baseFontSize)
  })
})
