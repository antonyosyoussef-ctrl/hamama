/**
 * Merchant Home — Story 5.2: redirect to orders tab group.
 */
import { Redirect } from 'expo-router'

export default function MerchantHomeScreen() {
  return <Redirect href="/(home)/orders/new-orders" />
}
