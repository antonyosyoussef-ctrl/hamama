/**
 * useTablet.test.ts — Story 10.3: Tablet breakpoint hook
 *
 * AC1: isTablet = true when width >= 600dp
 * AC6: isTablet = false when width < 600dp (phone regression)
 */

import { useWindowDimensions } from 'react-native'
import { useTablet, TABLET_BREAKPOINT } from '../hooks/useTablet'

const mockUseWindowDimensions = useWindowDimensions as jest.Mock

describe('useTablet', () => {
  it('TABLET_BREAKPOINT is 600', () => {
    expect(TABLET_BREAKPOINT).toBe(600)
  })

  it('returns true when width is exactly 600dp (breakpoint boundary)', () => {
    mockUseWindowDimensions.mockReturnValue({ width: 600, height: 800 })
    expect(useTablet()).toBe(true)
  })

  it('returns true when width is 768dp (standard tablet)', () => {
    mockUseWindowDimensions.mockReturnValue({ width: 768, height: 1024 })
    expect(useTablet()).toBe(true)
  })

  it('returns true when width is 1024dp (iPad landscape)', () => {
    mockUseWindowDimensions.mockReturnValue({ width: 1024, height: 768 })
    expect(useTablet()).toBe(true)
  })

  it('returns false when width is 599dp (just below breakpoint)', () => {
    mockUseWindowDimensions.mockReturnValue({ width: 599, height: 812 })
    expect(useTablet()).toBe(false)
  })

  it('returns false when width is 375dp (iPhone SE)', () => {
    mockUseWindowDimensions.mockReturnValue({ width: 375, height: 812 })
    expect(useTablet()).toBe(false)
  })

  it('returns false when width is 390dp (iPhone 14)', () => {
    mockUseWindowDimensions.mockReturnValue({ width: 390, height: 844 })
    expect(useTablet()).toBe(false)
  })

  it('returns false when width is 412dp (Pixel 7)', () => {
    mockUseWindowDimensions.mockReturnValue({ width: 412, height: 892 })
    expect(useTablet()).toBe(false)
  })
})
