import { Stack } from 'expo-router'

/**
 * Auth stack navigator for the Driver app.
 * Screens: register → otp
 * Identity verification screens are in (verification) group to prevent
 * session-based redirect conflict (AC2 fix from code review).
 */
export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="register" />
      <Stack.Screen name="otp" />
    </Stack>
  )
}
