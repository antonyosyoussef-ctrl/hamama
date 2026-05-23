/**
 * Hamama UI — Sunrise / Sunset Calculator
 * Story 10.5: Auto Dark Mode After Sunset
 *
 * Deterministic offline calculation using the NOAA Sunrise Equation.
 * No network calls required. Falls back to Cairo, Egypt coordinates when
 * no location is provided.
 *
 * Reference:
 *   https://en.wikipedia.org/wiki/Sunrise_equation
 */

/** Cairo, Egypt — default location for sunrise/sunset calculation */
export const CAIRO_COORDS = { latitude: 30.0444, longitude: 31.2357 } as const

export interface SunTimes {
  sunrise: Date
  sunset: Date
}

const RAD = Math.PI / 180
const DEG = 180 / Math.PI

/** Convert a JavaScript Date to a Julian date (UTC). */
function toJulianDate(date: Date): number {
  return date.getTime() / 86_400_000 + 2_440_587.5
}

/** Convert a Julian date back to a JavaScript Date. */
function fromJulianDate(jd: number): Date {
  return new Date((jd - 2_440_587.5) * 86_400_000)
}

/**
 * Calculate civil sunrise and sunset for a given date and coordinates.
 *
 * Returns sunrise and sunset as UTC Date objects.
 * If the sun does not rise (polar night) or does not set (midnight sun),
 * both times are set to solar noon UTC as a safe fallback.
 *
 * @param date      - Date for which to calculate (time of day is ignored)
 * @param latitude  - Observer latitude in decimal degrees (north positive)
 * @param longitude - Observer longitude in decimal degrees (east positive)
 */
export function calcSunTimes(
  date: Date,
  latitude: number = CAIRO_COORDS.latitude,
  longitude: number = CAIRO_COORDS.longitude,
): SunTimes {
  const jd = toJulianDate(date)

  // n = number of days since J2000.0 (rounded)
  const n = Math.round(jd - 2_451_545.0 + 0.0008)

  // Mean solar noon Julian day (Jstar)
  const jStar = n - longitude / 360

  // Solar mean anomaly (degrees)
  const M = ((357.5291 + 0.98560028 * jStar) % 360 + 360) % 360

  // Equation of center
  const C =
    1.9148 * Math.sin(M * RAD) +
    0.02 * Math.sin(2 * M * RAD) +
    0.0003 * Math.sin(3 * M * RAD)

  // Ecliptic longitude (degrees)
  const lambda = ((M + C + 180 + 102.9372) % 360 + 360) % 360

  // Solar transit (solar noon) Julian day
  const jTransit =
    2_451_545.0 +
    jStar +
    0.0053 * Math.sin(M * RAD) -
    0.0069 * Math.sin(2 * lambda * RAD)

  // Sine of declination
  const sinDec = Math.sin(lambda * RAD) * Math.sin(23.4397 * RAD)
  const dec = Math.asin(sinDec)

  // Cosine of hour angle — elevation −0.8333° accounts for refraction and solar radius
  const cosH =
    (Math.sin(-0.8333 * RAD) - Math.sin(latitude * RAD) * sinDec) /
    (Math.cos(latitude * RAD) * Math.cos(dec))

  // Polar night (cosH > 1) or midnight sun (cosH < −1) — use noon as fallback
  const noon = fromJulianDate(jTransit)
  if (cosH > 1 || cosH < -1) {
    return { sunrise: noon, sunset: noon }
  }

  const hourAngle = Math.acos(cosH) * DEG

  return {
    sunrise: fromJulianDate(jTransit - hourAngle / 360),
    sunset: fromJulianDate(jTransit + hourAngle / 360),
  }
}

/**
 * Returns true if the given UTC time is between sunrise and sunset for the day.
 * Uses Cairo coordinates as the default fallback (Story 10.5 AC1).
 *
 * @param now       - Current UTC time to evaluate
 * @param latitude  - Observer latitude (defaults to Cairo)
 * @param longitude - Observer longitude (defaults to Cairo)
 */
export function isDaytime(
  now: Date,
  latitude: number = CAIRO_COORDS.latitude,
  longitude: number = CAIRO_COORDS.longitude,
): boolean {
  const { sunrise, sunset } = calcSunTimes(now, latitude, longitude)
  return now >= sunrise && now <= sunset
}
