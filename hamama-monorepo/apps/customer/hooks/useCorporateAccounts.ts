/**
 * useCorporateAccounts — Story 12.4: B2B Corporate Catering
 *
 * Returns corporate accounts the authenticated customer is a confirmed manager of.
 * Used to show/hide the "طلب باسم الشركة" toggle in checkout and profile.
 */
import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { getMyCorporateAccounts } from '@hamama/api-client'
import type { CorporateAccount } from '@hamama/shared-types'

export const CORPORATE_ACCOUNTS_QUERY_KEY = ['corporate', 'accounts'] as const

export interface UseCorporateAccountsReturn {
  accounts: CorporateAccount[]
  hasAccess: boolean
  isLoading: boolean
  error: Error | null
}

export function useCorporateAccounts(): UseCorporateAccountsReturn {
  const auth = getAuth()

  const { data, isLoading, error } = useQuery({
    queryKey: CORPORATE_ACCOUNTS_QUERY_KEY,
    queryFn: async () => {
      const user = auth.currentUser
      if (!user) throw new Error('Not authenticated')
      const idToken = await user.getIdToken()
      return getMyCorporateAccounts(idToken)
    },
    staleTime: 60_000,
    retry: 1,
  })

  return {
    accounts: data?.accounts ?? [],
    hasAccess: (data?.accounts.length ?? 0) > 0,
    isLoading,
    error: error as Error | null,
  }
}
