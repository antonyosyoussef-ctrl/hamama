/**
 * Tests: AppTheme color tokens
 * AC1 — All Hamama color tokens present with correct values
 * AC6 — minTouchTarget exported correctly
 */
import { AppTheme } from '../theme'
import { lightColors, darkColors } from '../theme/colors'

describe('AppTheme.colors (light palette)', () => {
  it('exports primary Terracotta Gold', () => {
    expect(AppTheme.colors.primary).toBe('#C17D3C')
  })

  it('exports background Warm Cream', () => {
    expect(AppTheme.colors.background).toBe('#FDF6ED')
  })

  it('exports secondary Deep Olive', () => {
    expect(AppTheme.colors.secondary).toBe('#5C6B3A')
  })

  it('exports error Warm Red', () => {
    expect(AppTheme.colors.error).toBe('#C0392B')
  })

  it('exports text Warm Dark', () => {
    expect(AppTheme.colors.text).toBe('#2C1810')
  })

  it('exports surface Light Amber', () => {
    expect(AppTheme.colors.surface).toBe('#FFF3E0')
  })

  it('has all required color keys on light palette', () => {
    const requiredKeys: Array<keyof typeof lightColors> = [
      'primary',
      'background',
      'secondary',
      'error',
      'text',
      'surface',
      'textSecondary',
      'border',
      'disabled',
      'textDisabled',
      'success',
      'onPrimary',
    ]
    requiredKeys.forEach((key) => {
      expect(AppTheme.colors[key]).toBeDefined()
      expect(typeof AppTheme.colors[key]).toBe('string')
      expect(AppTheme.colors[key]).toMatch(/^#[0-9A-Fa-f]{6}$/)
    })
  })
})

describe('AppTheme.dark.colors (dark palette)', () => {
  it('exports dark palette with all required keys', () => {
    const requiredKeys: Array<keyof typeof darkColors> = [
      'primary',
      'background',
      'secondary',
      'error',
      'text',
      'surface',
    ]
    requiredKeys.forEach((key) => {
      expect(AppTheme.dark.colors[key]).toBeDefined()
      expect(typeof AppTheme.dark.colors[key]).toBe('string')
      // Dark tokens should differ from light for bg/text
    })
  })

  it('dark background is darker than light background', () => {
    // Dark background should have lower brightness
    const lightBg = parseInt(lightColors.background.replace('#', ''), 16)
    const darkBg = parseInt(darkColors.background.replace('#', ''), 16)
    expect(darkBg).toBeLessThan(lightBg)
  })
})

describe('AppTheme.minTouchTarget', () => {
  it('exports minimum touch target of 48x48dp', () => {
    expect(AppTheme.minTouchTarget.width).toBe(48)
    expect(AppTheme.minTouchTarget.height).toBe(48)
  })
})
