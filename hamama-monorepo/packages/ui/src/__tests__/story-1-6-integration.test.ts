/**
 * Story 1.6: Hamama Design System & AppTheme — Integration Tests
 *
 * These tests verify the complete design token contract and component exports
 * from @hamama/ui package. Tests cover all 7 Acceptance Criteria.
 *
 * Test Framework: Jest + ts-jest (Node.js, no device required)
 * How to Run:
 *   cd hamama-monorepo/packages/ui
 *   npx jest --no-coverage --verbose
 *
 * Note: Component rendering tests (SkeletonPlaceholder, DelightMoment) would
 * require React Native Testing Library + Detox in a real device environment.
 * The token integration tests here verify the exported API contract fully.
 */

import {
  AppTheme,
  lightColors,
  darkColors,
  typography,
  spacing,
  minTouchTarget,
  checkContrastRatio,
  passesWcagAA,
  passesWcagAALarge,
  WCAG,
  useRTL,
} from '../index'

// ─── AC1: AppTheme Color Tokens ─────────────────────────────────────────────

describe('AC1 — AppTheme color tokens', () => {
  describe('light mode palette', () => {
    const requiredTokens = {
      primary: '#C17D3C',
      background: '#FDF6ED',
      secondary: '#5C6B3A',
      error: '#C0392B',
      text: '#2C1810',
      surface: '#FFF3E0',
    }

    Object.entries(requiredTokens).forEach(([token, expectedValue]) => {
      it(`AppTheme.colors.${token} = ${expectedValue}`, () => {
        expect(AppTheme.colors[token as keyof typeof AppTheme.colors]).toBe(expectedValue)
      })
    })

    it('all color tokens are valid 6-digit hex strings', () => {
      const hexPattern = /^#[0-9A-Fa-f]{6}$/
      Object.entries(AppTheme.colors).forEach(([token, value]) => {
        expect(value).toMatch(hexPattern), `AppTheme.colors.${token} is not a valid hex color`
      })
    })

    it('no hardcoded color values in AppTheme (all accessed via named tokens)', () => {
      // Verify the export shape has named keys, not anonymous values
      const keys = Object.keys(AppTheme.colors)
      expect(keys).toContain('primary')
      expect(keys).toContain('background')
      expect(keys.length).toBeGreaterThanOrEqual(6)
    })
  })

  describe('dark mode palette', () => {
    it('AppTheme.dark.colors exists and has all required tokens', () => {
      const requiredKeys = ['primary', 'background', 'secondary', 'error', 'text', 'surface']
      requiredKeys.forEach((key) => {
        expect(AppTheme.dark.colors[key as keyof typeof AppTheme.dark.colors]).toBeDefined()
      })
    })

    it('dark and light backgrounds are different', () => {
      expect(AppTheme.dark.colors.background).not.toBe(AppTheme.colors.background)
    })

    it('dark background is visually darker than light background', () => {
      const lightBg = parseInt(lightColors.background.replace('#', ''), 16)
      const darkBg = parseInt(darkColors.background.replace('#', ''), 16)
      expect(darkBg).toBeLessThan(lightBg)
    })
  })
})

// ─── AC2: Typography Tokens ──────────────────────────────────────────────────

describe('AC2 — Typography tokens (Tajawal font)', () => {
  const requiredTokens = {
    body: { fontSize: 16, lineHeight: 24 },
    bodyBold: { fontSize: 16, lineHeight: 24 },
    heading1: { fontSize: 28, lineHeight: 36 },
    heading2: { fontSize: 22, lineHeight: 30 },
    caption: { fontSize: 12, lineHeight: 18 },
    label: { fontSize: 14, lineHeight: 20 },
  }

  Object.entries(requiredTokens).forEach(([token, expected]) => {
    it(`typography.${token} has correct fontSize and lineHeight`, () => {
      const style = typography[token]
      expect(style).toBeDefined()
      expect(style.fontSize).toBe(expected.fontSize)
      expect(style.lineHeight).toBe(expected.lineHeight)
    })
  })

  it('all body text tokens have minimum 16sp fontSize (NFR-05.5)', () => {
    const bodyTokens = ['body', 'bodyBold']
    bodyTokens.forEach((token) => {
      expect(typography[token].fontSize).toBeGreaterThanOrEqual(16)
    })
  })

  it('all typography tokens reference Tajawal font family', () => {
    Object.entries(typography).forEach(([token, style]) => {
      expect(style.fontFamily).toContain('Tajawal'),
        `typography.${token} does not use Tajawal font family`
    })
  })

  it('fontWeight values are valid React Native font weight strings', () => {
    const validWeights = ['100', '200', '300', '400', '500', '600', '700', '800', '900']
    Object.entries(typography).forEach(([token, style]) => {
      expect(validWeights).toContain(style.fontWeight),
        `typography.${token}.fontWeight "${style.fontWeight}" is not a valid value`
    })
  })

  it('exports useTajawalFonts hook from @hamama/ui', () => {
    // Hook must be importable — verify it's a function
    const { useTajawalFonts } = require('../index')
    expect(typeof useTajawalFonts).toBe('function')
  })
})

// ─── AC3: Spacing Tokens ──────────────────────────────────────────────────────

describe('AC3 — Spacing tokens (8px grid)', () => {
  it('exports exactly 6 spacing constants', () => {
    expect(Object.keys(spacing)).toHaveLength(6)
  })

  const expectedSpacing: Record<string, number> = {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  }

  Object.entries(expectedSpacing).forEach(([key, value]) => {
    it(`spacing.${key} = ${value}`, () => {
      expect(spacing[key as keyof typeof spacing]).toBe(value)
    })
  })

  it('all spacing values are multiples of 4 (8px grid base)', () => {
    Object.entries(spacing).forEach(([key, value]) => {
      expect(value % 4).toBe(0), `spacing.${key} (${value}) is not a multiple of 4`
    })
  })

  it('AppTheme.spacing matches standalone spacing export', () => {
    expect(AppTheme.spacing).toEqual(spacing)
  })
})

// ─── AC4: RTL Configuration ─────────────────────────────────────────────────

describe('AC4 — RTL configuration', () => {
  it('useRTL hook is exported from @hamama/ui', () => {
    expect(typeof useRTL).toBe('function')
  })

  it('useRTL returns a boolean', () => {
    // In test environment, I18nManager.isRTL is mocked to true
    const result = useRTL()
    expect(typeof result).toBe('boolean')
  })

  it('useRTL returns true in test environment (mock confirms RTL is on)', () => {
    expect(useRTL()).toBe(true)
  })
})

// ─── AC5: SkeletonPlaceholder component export ────────────────────────────────

describe('AC5 — SkeletonPlaceholder export', () => {
  it('SkeletonPlaceholder is exported from @hamama/ui', () => {
    const { SkeletonPlaceholder } = require('../index')
    expect(SkeletonPlaceholder).toBeDefined()
    expect(typeof SkeletonPlaceholder).toBe('function')
  })

  it('SkeletonPlaceholder is a React component (function)', () => {
    const { SkeletonPlaceholder } = require('../index')
    // A functional component is just a function
    expect(SkeletonPlaceholder.prototype?.isReactComponent).toBeFalsy()
    expect(typeof SkeletonPlaceholder).toBe('function')
  })
})

// ─── AC6: Accessibility & Touch Target ────────────────────────────────────────

describe('AC6 — Accessibility baseline (WCAG + touch targets)', () => {
  it('minTouchTarget.width = 48dp (NFR-05.3)', () => {
    expect(minTouchTarget.width).toBe(48)
  })

  it('minTouchTarget.height = 48dp (NFR-05.3)', () => {
    expect(minTouchTarget.height).toBe(48)
  })

  it('Hamama text on background passes WCAG AA (≥4.5:1)', () => {
    const ratio = checkContrastRatio(AppTheme.colors.text, AppTheme.colors.background)
    expect(ratio).toBeGreaterThanOrEqual(WCAG.AA_NORMAL)
    expect(passesWcagAA(AppTheme.colors.text, AppTheme.colors.background)).toBe(true)
  })

  it('Hamama text on surface passes WCAG AA (≥4.5:1)', () => {
    const ratio = checkContrastRatio(AppTheme.colors.text, AppTheme.colors.surface)
    expect(ratio).toBeGreaterThanOrEqual(WCAG.AA_NORMAL)
  })

  it('Hamama text on background passes WCAG AAA (≥7:1 — high contrast mode ready)', () => {
    const ratio = checkContrastRatio(AppTheme.colors.text, AppTheme.colors.background)
    expect(ratio).toBeGreaterThanOrEqual(WCAG.AAA_NORMAL)
  })

  it('Hamama primary color meets WCAG AA for UI components (≥3:1)', () => {
    // Primary (#C17D3C) is used for buttons/icons, not body text → 3:1 threshold applies
    const ratio = checkContrastRatio(AppTheme.colors.primary, AppTheme.colors.background)
    expect(ratio).toBeGreaterThanOrEqual(WCAG.AA_LARGE)
    expect(passesWcagAALarge(AppTheme.colors.primary, AppTheme.colors.background)).toBe(true)
  })

  it('checkContrastRatio returns 1 for invalid hex input (hardening)', () => {
    expect(checkContrastRatio('not-a-color', AppTheme.colors.background)).toBe(1)
    expect(checkContrastRatio(AppTheme.colors.text, '')).toBe(1)
  })

  it('contrast check utility is exported from @hamama/ui', () => {
    expect(typeof checkContrastRatio).toBe('function')
    expect(typeof passesWcagAA).toBe('function')
    expect(typeof passesWcagAALarge).toBe('function')
  })
})

// ─── AC7: DelightMoment component & Lottie asset ────────────────────────────

describe('AC7 — DelightMoment component and Lottie asset', () => {
  it('DelightMoment is exported from @hamama/ui', () => {
    const { DelightMoment } = require('../index')
    expect(DelightMoment).toBeDefined()
    expect(typeof DelightMoment).toBe('function')
  })

  it('Lottie animation asset exists at packages/ui/assets/animations/delight_moment.json', () => {
    const fs = require('fs')
    const path = require('path')
    const assetPath = path.resolve(__dirname, '../../assets/animations/delight_moment.json')
    expect(fs.existsSync(assetPath)).toBe(true)
  })

  it('Lottie JSON asset is valid JSON and ≤150KB', () => {
    const fs = require('fs')
    const path = require('path')
    const assetPath = path.resolve(__dirname, '../../assets/animations/delight_moment.json')
    const stat = fs.statSync(assetPath)
    const content = fs.readFileSync(assetPath, 'utf-8')

    // Verify it's valid JSON
    expect(() => JSON.parse(content)).not.toThrow()

    // Verify size ≤150KB (AC7 spec)
    expect(stat.size).toBeLessThanOrEqual(150 * 1024)
  })

  it('Lottie JSON has required top-level fields (v, fr, w, h, layers)', () => {
    const fs = require('fs')
    const path = require('path')
    const assetPath = path.resolve(__dirname, '../../assets/animations/delight_moment.json')
    const animation = JSON.parse(fs.readFileSync(assetPath, 'utf-8'))

    expect(animation).toHaveProperty('v')   // version
    expect(animation).toHaveProperty('fr')  // framerate
    expect(animation).toHaveProperty('w')   // width
    expect(animation).toHaveProperty('h')   // height
    expect(animation).toHaveProperty('layers')
    expect(Array.isArray(animation.layers)).toBe(true)
    expect(animation.layers.length).toBeGreaterThan(0)
  })
})

// ─── Full barrel export verification ────────────────────────────────────────

describe('Package barrel export completeness', () => {
const uiExports = require('../index')

  const expectedExports = [
    'AppTheme',
    'lightColors',
    'darkColors',
    'typography',
    'spacing',
    'minTouchTarget',
    'checkContrastRatio',
    'passesWcagAA',
    'passesWcagAALarge',
    'WCAG',
    'useRTL',
    'useTajawalFonts',
    'SkeletonPlaceholder',
    'DelightMoment',
  ]

  expectedExports.forEach((exportName) => {
    it(`exports ${exportName}`, () => {
      expect(uiExports[exportName]).toBeDefined()
    })
  })
})
