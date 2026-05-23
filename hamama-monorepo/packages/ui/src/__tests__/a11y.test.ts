/**
 * Tests: Accessibility utilities — WCAG contrast ratio
 * AC6 — checkContrastRatio returns correct pass/fail for Hamama palette
 *
 * Reference contrast calculations (WCAG 2.1):
 * - text (#2C1810) on background (#FDF6ED): ~13.5:1 → passes AA and AAA
 * - text (#2C1810) on surface (#FFF3E0): ~12.8:1 → passes AA and AAA
 * - primary (#C17D3C) on background (#FDF6ED): ~3.2:1 → UI components AA pass (≥3:1), but fails normal text AA
 */
import { checkContrastRatio, passesWcagAA, passesWcagAALarge, WCAG, minTouchTarget } from '../theme/a11y'

describe('checkContrastRatio', () => {
  it('returns a number between 1 and 21', () => {
    const ratio = checkContrastRatio('#000000', '#FFFFFF')
    expect(ratio).toBeGreaterThanOrEqual(1)
    expect(ratio).toBeLessThanOrEqual(21)
  })

  it('black on white returns 21:1', () => {
    const ratio = checkContrastRatio('#000000', '#FFFFFF')
    expect(ratio).toBe(21)
  })

  it('white on white returns 1:1', () => {
    const ratio = checkContrastRatio('#FFFFFF', '#FFFFFF')
    expect(ratio).toBe(1)
  })

  it('Hamama text on background passes WCAG AAA (≥7:1)', () => {
    // text (#2C1810) on background (#FDF6ED) — dark brown on cream
    const ratio = checkContrastRatio('#2C1810', '#FDF6ED')
    expect(ratio).toBeGreaterThanOrEqual(WCAG.AAA_NORMAL)
  })

  it('Hamama text on surface passes WCAG AA (≥4.5:1)', () => {
    // text (#2C1810) on surface (#FFF3E0)
    const ratio = checkContrastRatio('#2C1810', '#FFF3E0')
    expect(ratio).toBeGreaterThanOrEqual(WCAG.AA_NORMAL)
  })

  it('Hamama primary on background meets UI component AA (≥3:1) for large UI elements', () => {
    // primary (#C17D3C) on background (#FDF6ED) — used for buttons, not body text
    const ratio = checkContrastRatio('#C17D3C', '#FDF6ED')
    expect(ratio).toBeGreaterThanOrEqual(WCAG.AA_LARGE)
  })

  it('is symmetric — foreground and background can be swapped', () => {
    const ratio1 = checkContrastRatio('#2C1810', '#FDF6ED')
    const ratio2 = checkContrastRatio('#FDF6ED', '#2C1810')
    expect(ratio1).toBe(ratio2)
  })
})

describe('passesWcagAA', () => {
  it('returns true for high-contrast pair', () => {
    expect(passesWcagAA('#000000', '#FFFFFF')).toBe(true)
  })

  it('returns false for identical colors', () => {
    expect(passesWcagAA('#FFFFFF', '#FFFFFF')).toBe(false)
  })

  it('text on Hamama background passes AA', () => {
    expect(passesWcagAA('#2C1810', '#FDF6ED')).toBe(true)
  })
})

describe('passesWcagAALarge', () => {
  it('primary on Hamama background passes large text AA', () => {
    expect(passesWcagAALarge('#C17D3C', '#FDF6ED')).toBe(true)
  })
})

describe('checkContrastRatio — edge cases', () => {
  it('returns 1 for invalid foreground color', () => {
    expect(checkContrastRatio('not-a-color', '#FFFFFF')).toBe(1)
  })

  it('returns 1 for invalid background color', () => {
    expect(checkContrastRatio('#000000', 'invalid')).toBe(1)
  })

  it('returns 1 for empty string', () => {
    expect(checkContrastRatio('', '#FFFFFF')).toBe(1)
  })

  it('handles lowercase hex correctly', () => {
    const upper = checkContrastRatio('#2C1810', '#FDF6ED')
    const lower = checkContrastRatio('#2c1810', '#fdf6ed')
    expect(upper).toBe(lower)
  })
})

describe('minTouchTarget', () => {
  it('minimum touch target is 48x48dp', () => {
    expect(minTouchTarget.width).toBe(48)
    expect(minTouchTarget.height).toBe(48)
  })
})
