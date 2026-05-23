/**
 * Unit tests — useLocationOnce hook (Story 3.1)
 *
 * Tests GPS permission granted, denied, and error scenarios.
 * Mocks expo-location to avoid device dependency.
 */
import { useLocationOnce } from '../use-location'

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}))

const Location = require('expo-location') as {
  requestForegroundPermissionsAsync: jest.Mock
  getCurrentPositionAsync: jest.Mock
}

describe('useLocationOnce', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('returns lat/lng when permission is granted', async () => {
    Location.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' })
    Location.getCurrentPositionAsync.mockResolvedValue({
      coords: { latitude: 30.0444, longitude: 31.2357 },
    })

    const result = await useLocationOnce()

    expect(result.granted).toBe(true)
    expect(result.lat).toBeCloseTo(30.0444)
    expect(result.lng).toBeCloseTo(31.2357)
  })

  it('returns granted=false when permission is denied', async () => {
    Location.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' })

    const result = await useLocationOnce()

    expect(result.granted).toBe(false)
    expect(result.lat).toBeNull()
    expect(result.lng).toBeNull()
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled()
  })

  it('returns granted=false on GPS error', async () => {
    Location.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' })
    Location.getCurrentPositionAsync.mockRejectedValue(new Error('GPS unavailable'))

    const result = await useLocationOnce()

    expect(result.granted).toBe(false)
    expect(result.lat).toBeNull()
    expect(result.lng).toBeNull()
  })
})
