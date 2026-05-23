import { Stack } from 'expo-router'

/**
 * Verification group navigator for Driver app — Story 2.3.
 *
 * Intentionally SEPARATE from the (auth) group so that
 * the Firebase session check in _layout.tsx does NOT
 * redirect authenticated drivers away from these screens.
 *
 * Flow: verify-identity → verify-selfie → verification-pending
 * These screens require an active Firebase session (driver registered via OTP).
 */
export default function VerificationLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="verify-identity" />
      <Stack.Screen name="verify-selfie" />
      <Stack.Screen name="verification-pending" />
    </Stack>
  )
}
