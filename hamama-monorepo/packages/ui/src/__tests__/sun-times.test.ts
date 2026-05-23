/**
 * Tests: Sunrise/Sunset Calculator — Story 10.5
 *
 * Covers:
 *  - calcSunTimes returns sunrise before solar noon and sunset after noon (AC1, AC2)
 *  - Sunrise is always before sunset (AC1, AC2)
 *  - isDaytime returns false before sunrise (AC1)
 *  - isDaytime returns true during the day (AC1)
 *  - isDaytime returns false after sunset (AC2)
 *  - Cairo fallback coordinates used by default (AC1)
 *  - Polar-night fallback: both times equal noon (edge case)
 */

import { calcSunTimes, isDaytime, CAIRO_COORDS } from '../utils/sun-times'

// ─── Cairo spring equinox — 20 March 2026 ─────────────────────────────────────
//  Expected (approx UTC): sunrise ≈ 03:46, sunset ≈ 15:48  (Cairo is UTC+2)

const SPRING_DATE = new Date('2026-03-20T12:00:00.000Z')

describe('calcSunTimes — Cairo spring equinox', () => {
  const { sunrise, sunset } = calcSunTimes(SPRING_DATE)

  it('returns Date objects for sunrise and sunset', () => {
    expect(sunrise).toBeInstanceOf(Date)
    expect(sunset).toBeInstanceOf(Date)
  })

  it('sunrise is before solar noon UTC', () => {
    const noonUTC = new Date('2026-03-20T12:00:00.000Z')
    expect(sunrise.getTime()).toBeLessThan(noonUTC.getTime())
  })

  it('sunset is after solar noon UTC', () => {
    const noonUTC = new Date('2026-03-20T12:00:00.000Z')
    expect(sunset.getTime()).toBeGreaterThan(noonUTC.getTime())
  })

  it('sunrise is before sunset', () => {
    expect(sunrise.getTime()).toBeLessThan(sunset.getTime())
  })

  it('day length is between 10 and 14 hours at equinox', () => {
    const dayLengthHours = (sunset.getTime() - sunrise.getTime()) / 3_600_000
    expect(dayLengthHours).toBeGreaterThan(10)
    expect(dayLengthHours).toBeLessThan(14)
  })
})

// ─── Cairo summer solstice — 21 June 2026 ────────────────────────────────────

const SUMMER_DATE = new Date('2026-06-21T12:00:00.000Z')

describe('calcSunTimes — Cairo summer solstice', () => {
  const { sunrise, sunset } = calcSunTimes(SUMMER_DATE)

  it('day is longer in summer than at equinox', () => {
    const { sunrise: sEquinox, sunset: sEquinoxSet } = calcSunTimes(SPRING_DATE)
    const equinoxDay = sEquinoxSet.getTime() - sEquinox.getTime()
    const summerDay = sunset.getTime() - sunrise.getTime()
    expect(summerDay).toBeGreaterThan(equinoxDay)
  })
})

// ─── Cairo winter solstice — 21 December 2026 ────────────────────────────────

const WINTER_DATE = new Date('2026-12-21T12:00:00.000Z')

describe('calcSunTimes — Cairo winter solstice', () => {
  const { sunrise, sunset } = calcSunTimes(WINTER_DATE)

  it('day is shorter in winter than at equinox', () => {
    const { sunrise: sEquinox, sunset: sEquinoxSet } = calcSunTimes(SPRING_DATE)
    const equinoxDay = sEquinoxSet.getTime() - sEquinox.getTime()
    const winterDay = sunset.getTime() - sunrise.getTime()
    expect(winterDay).toBeLessThan(equinoxDay)
  })
})

// ─── CAIRO_COORDS exported constant ──────────────────────────────────────────

describe('CAIRO_COORDS', () => {
  it('has latitude in Egypt northern range', () => {
    expect(CAIRO_COORDS.latitude).toBeGreaterThan(29)
    expect(CAIRO_COORDS.latitude).toBeLessThan(31)
  })

  it('has longitude in Egypt eastern range', () => {
    expect(CAIRO_COORDS.longitude).toBeGreaterThan(30)
    expect(CAIRO_COORDS.longitude).toBeLessThan(33)
  })
})

// ─── isDaytime — before sunrise (AC1) ────────────────────────────────────────

describe('isDaytime', () => {
  // Cairo UTC+2 — at midnight UTC (02:00 Cairo) sun is definitely down
  const midnight = new Date('2026-03-20T00:00:00.000Z')
  // At noon UTC (14:00 Cairo) sun is definitely up
  const noon = new Date('2026-03-20T10:00:00.000Z')

  it('returns false before sunrise (midnight UTC in Cairo)', () => {
    expect(isDaytime(midnight)).toBe(false)
  })

  it('returns true at midday (10:00 UTC in Cairo = 12:00 local)', () => {
    expect(isDaytime(noon)).toBe(true)
  })

  it('returns false after sunset (20:00 UTC = 22:00 Cairo)', () => {
    const afterSunset = new Date('2026-03-20T20:00:00.000Z')
    expect(isDaytime(afterSunset)).toBe(false)
  })

  it('uses Cairo coords by default (same result when passed explicitly)', () => {
    const explicit = isDaytime(noon, CAIRO_COORDS.latitude, CAIRO_COORDS.longitude)
    const defaultCoords = isDaytime(noon)
    expect(explicit).toBe(defaultCoords)
  })
})

// ─── Polar night edge case ─────────────────────────────────────────────────────

describe('calcSunTimes — polar night fallback', () => {
  it('returns equal sunrise and sunset (noon) when polar night occurs', () => {
    // North Pole in December: definitely polar night
    const northPole = new Date('2026-12-21T00:00:00.000Z')
    const { sunrise, sunset } = calcSunTimes(northPole, 89.9, 0)
    expect(sunrise.getTime()).toBe(sunset.getTime())
  })
})
