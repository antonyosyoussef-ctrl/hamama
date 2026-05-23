/**
 * Tests: Spacing tokens
 * AC3 — 6 spacing constants match exact spec values
 */
import { AppTheme } from '../theme'
import { spacing } from '../theme/spacing'

describe('AppTheme.spacing', () => {
  it('exports xs = 4', () => {
    expect(spacing.xs).toBe(4)
  })

  it('exports sm = 8', () => {
    expect(spacing.sm).toBe(8)
  })

  it('exports md = 16', () => {
    expect(spacing.md).toBe(16)
  })

  it('exports lg = 24', () => {
    expect(spacing.lg).toBe(24)
  })

  it('exports xl = 32', () => {
    expect(spacing.xl).toBe(32)
  })

  it('exports xxl = 48', () => {
    expect(spacing.xxl).toBe(48)
  })

  it('has exactly 6 spacing constants', () => {
    const keys = Object.keys(spacing)
    expect(keys).toHaveLength(6)
    expect(keys).toEqual(expect.arrayContaining(['xs', 'sm', 'md', 'lg', 'xl', 'xxl']))
  })

  it('spacing values follow 8px grid (multiples of 4)', () => {
    Object.values(spacing).forEach((value) => {
      expect(value % 4).toBe(0)
    })
  })

  it('AppTheme.spacing matches standalone spacing export', () => {
    expect(AppTheme.spacing).toEqual(spacing)
  })
})
