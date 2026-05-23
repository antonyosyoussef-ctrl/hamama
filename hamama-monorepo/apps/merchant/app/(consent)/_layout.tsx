import { Stack } from 'expo-router'

/**
 * Consent layout for Merchant app.
 * Wraps the PDPL consent screen shown before the merchant accesses the app.
 * Header is hidden — the consent screen manages its own UI.
 */
export default function ConsentLayout() {
  return <Stack screenOptions={{ headerShown: false }} />
}
