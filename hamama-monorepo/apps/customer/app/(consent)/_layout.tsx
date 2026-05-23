import { Stack } from 'expo-router'

/**
 * Consent group navigator for Customer app — Story 2.6.
 *
 * Intentionally SEPARATE from the (auth) group so that
 * the Firebase session check in _layout.tsx does NOT
 * redirect authenticated users away from this screen.
 *
 * Flow: OTP registration (isNewUser=true) → consent → (home)
 * This screen requires an active Firebase session (user just registered).
 */
export default function ConsentLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="consent"
        options={{
          gestureEnabled: false,      // AC1: user must tap CTA — no back-swipe bypass
          headerBackVisible: false,   // belt-and-suspenders for iOS header back
        }}
      />
    </Stack>
  )
}
