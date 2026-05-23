import { Stack } from 'expo-router'

/**
 * Home layout for Merchant app — Story 5.2 update + Story 10.1.
 * Uses Stack to allow orders/ tab group as nested navigator.
 */
export default function HomeLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="orders" />
      <Stack.Screen name="inventory" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="earnings" />
      <Stack.Screen name="subscription" />
      <Stack.Screen name="accessibility" />
      {/* Story 13-2: Merchant analytics dashboard */}
      <Stack.Screen name="analytics" />
      {/* Story 13-4: Merchant notification preferences */}
      <Stack.Screen name="notification-settings" />
      {/* Story 14-3: Live Kitchen Streaming */}
      <Stack.Screen name="live-stream" options={{ headerShown: false }} />
      <Stack.Screen name="stream-history" />
    </Stack>
  )
}
