/**
 * useLocationOnce — Story 3.1 AC1/AC2/AC3
 *
 * Requests foreground GPS permission and returns current position.
 * This is a plain async function (not a React hook) — called during event handlers
 * or useEffect, NOT directly during render.
 *
 * Named with "use" prefix to signal GPS intent to developers and because it
 * follows the single-call pattern (not a continuous subscription).
 *
 * AC1: Called in otp.tsx after OTP success for registration — merged with OTP step.
 * AC4: Called in GPSLocationPicker when user taps "استخدم موقعي الحالي".
 */
import * as Location from 'expo-location'

export interface LocationResult {
  lat: number | null
  lng: number | null
  granted: boolean
}

export async function useLocationOnce(): Promise<LocationResult> {
  const { status } = await Location.requestForegroundPermissionsAsync()

  if (status !== 'granted') {
    return { lat: null, lng: null, granted: false }
  }

  try {
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    })
    return {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      granted: true,
    }
  } catch {
    // GPS unavailable (no signal, airplane mode, etc.) — treat as denied
    return { lat: null, lng: null, granted: false }
  }
}
