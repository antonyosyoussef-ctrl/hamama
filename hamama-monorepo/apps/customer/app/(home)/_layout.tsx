import { Stack } from 'expo-router'

/**
 * Home layout for Customer app.
 * Story 2.2 & 2.5: Session persistence.
 * Story 3.1 AC4: gps-picker opens as a modal overlay.
 * Story 3.3: Search, category, cart, reorder screens.
 * Story 4.1: Checkout flow + order confirmation.
 * Full customer interface implemented in Stories 3.x + 4.x.
 */
export default function HomeLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="profile" />
      <Stack.Screen
        name="gps-picker"
        options={{ presentation: 'modal', headerShown: false }}
      />
      <Stack.Screen name="search" />
      <Stack.Screen name="category" />
      <Stack.Screen name="cart" />
      <Stack.Screen name="reorder" />
      <Stack.Screen name="checkout" />
      <Stack.Screen name="order-confirmation" />
      {/* Story 12.8: Pre-launch city gate */}
      <Stack.Screen name="pre-launch" options={{ headerShown: false }} />
      {/* Story 13-1: Real-time driver GPS map */}
      <Stack.Screen name="track-map" options={{ headerShown: false }} />
      {/* Story 13-3: Meeza card payment WebView */}
      <Stack.Screen name="card-payment" options={{ headerShown: false }} />
      {/* Story 13-4: Notification preferences */}
      <Stack.Screen name="notification-settings" options={{ headerShown: false }} />
      {/* Story 14-3: Live kitchen stream viewer */}
      <Stack.Screen name="watch-stream" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
    </Stack>
  )
}
