/**
 * rankDriverCandidates Unit Tests — Story 6.6 AC4 + Story 6.7 AC6
 *
 * Tests senior customer → VIP > Star > Standard priority in assignment ranking.
 * Tests seniorHardFilter option that excludes standard-tier drivers (Story 6.7 AC6).
 */
import { rankDriverCandidates } from '../orders.service'

const makeDriver = (id: string, tier: string) => ({ id, tier })

describe('rankDriverCandidates (Story 6.6 AC4 + Story 6.7 AC6)', () => {
  it('returns drivers in original order for non-senior customer', () => {
    const drivers = [
      makeDriver('d1', 'standard'),
      makeDriver('d2', 'star'),
      makeDriver('d3', 'standard'),
    ]
    expect(rankDriverCandidates(drivers, false)).toEqual(drivers)
  })

  it('places vip drivers before star drivers before standard for senior customer', () => {
    const drivers = [
      makeDriver('d1', 'standard'),
      makeDriver('d2', 'star'),
      makeDriver('d3', 'standard'),
      makeDriver('d4', 'vip'),
    ]
    const result = rankDriverCandidates(drivers, true)

    expect(result[0].tier).toBe('vip')
    expect(result[1].tier).toBe('star')
    expect(result[2].tier).toBe('standard')
    expect(result[3].tier).toBe('standard')
  })

  it('VIP always ranks above Star regardless of original order', () => {
    const drivers = [
      makeDriver('d1', 'standard'),
      makeDriver('d2', 'star'),
      makeDriver('d3', 'vip'),
    ]
    const result = rankDriverCandidates(drivers, true)

    expect(result[0].id).toBe('d3') // vip
    expect(result[1].id).toBe('d2') // star
    expect(result[2].id).toBe('d1') // standard
  })

  it('preserves relative order within same-tier group', () => {
    const drivers = [
      makeDriver('d1', 'vip'),
      makeDriver('d2', 'vip'),
      makeDriver('d3', 'star'),
      makeDriver('d4', 'standard'),
    ]
    const result = rankDriverCandidates(drivers, true)
    expect(result[0].id).toBe('d1')
    expect(result[1].id).toBe('d2')
    expect(result[2].id).toBe('d3')
    expect(result[3].id).toBe('d4')
  })

  it('handles all-standard pool — returns unchanged for senior customer', () => {
    const drivers = [makeDriver('d1', 'standard'), makeDriver('d2', 'standard')]
    const result = rankDriverCandidates(drivers, true)
    expect(result).toEqual(drivers)
  })

  it('handles empty pool', () => {
    expect(rankDriverCandidates([], true)).toEqual([])
    expect(rankDriverCandidates([], false)).toEqual([])
  })

  // ── Story 6.7 AC6: senior hard-filter ───────────────────────────────────

  it('excludes standard drivers when seniorHardFilter is true', () => {
    const drivers = [
      makeDriver('d1', 'standard'),
      makeDriver('d2', 'star'),
      makeDriver('d3', 'standard'),
      makeDriver('d4', 'vip'),
    ]
    const result = rankDriverCandidates(drivers, true, true)

    expect(result.every((d) => d.tier !== 'standard')).toBe(true)
    expect(result).toHaveLength(2)
    expect(result[0].id).toBe('d4') // vip
    expect(result[1].id).toBe('d2') // star
  })

  it('returns empty when only standard drivers exist with hard-filter', () => {
    const drivers = [makeDriver('d1', 'standard'), makeDriver('d2', 'standard')]
    const result = rankDriverCandidates(drivers, true, true)
    expect(result).toHaveLength(0)
  })

  it('seniorHardFilter has no effect when isSeniorCustomer is false', () => {
    const drivers = [
      makeDriver('d1', 'standard'),
      makeDriver('d2', 'star'),
    ]
    // Without senior flag, hard filter is ignored
    const result = rankDriverCandidates(drivers, false, true)
    expect(result).toEqual(drivers)
  })
})
