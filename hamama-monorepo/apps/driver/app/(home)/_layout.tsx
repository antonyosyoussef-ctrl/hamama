import { Stack } from 'expo-router'

/**
 * Home layout for Driver app — Story 10.1: Stack navigator for sub-screens.
 */
export default function HomeLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="deliver" />
      <Stack.Screen name="earnings" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="route" />
      <Stack.Screen name="tier-progress" />
      <Stack.Screen name="accessibility" />
    </Stack>
  )
}
