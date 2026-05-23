/**
 * useAddresses — Story 4.1 AC7
 *
 * Fetches the customer's saved delivery addresses.
 * Used in checkout Step 1 for address selection.
 */
import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { getCustomerAddresses } from '@hamama/api-client'
import { ADDRESS_KEYS } from '../constants/query-keys'
import type { CustomerAddress } from '@hamama/shared-types'

export function useAddresses() {
  const query = useQuery({
    queryKey: ADDRESS_KEYS.list,
    queryFn: async () => {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) throw new Error('Not authenticated')
      const idToken = await user.getIdToken()
      return getCustomerAddresses(idToken)
    },
    staleTime: 2 * 60 * 1000, // 2 minutes cache
  })

  return {
    addresses: query.data as CustomerAddress[] | undefined,
    isLoading: query.isLoading,
    error: query.error,
  }
}
