/**
 * Profile Stack Layout — Story 3.2 + Story 7.3 + Story 10.1 + Story 11.1 + Story 11.2 + Story 12.5
 *
 * Provides a Stack navigator for profile sub-screens:
 *   - addresses (Manage Addresses)
 *   - add-address (Add new address via GPS + label)
 *   - referral (Referral code share & rewards — Story 7.3)
 *   - accessibility (Accessibility settings — Story 10.1)
 *   - hamama-plus (Hamama Plus subscription — Story 11.1)
 *   - recurring-orders (Manage recurring schedules — Story 11.2)
 *   - wallet (Hamama Pay wallet — Story 12.5)
 */
import { Stack } from 'expo-router'

export default function ProfileLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="addresses" />
      <Stack.Screen name="add-address" options={{ presentation: 'modal' }} />
      <Stack.Screen name="referral" />
      <Stack.Screen name="accessibility" />
      <Stack.Screen name="hamama-plus" />
      <Stack.Screen name="recurring-orders" />
      <Stack.Screen name="wallet" />
    </Stack>
  )
}
