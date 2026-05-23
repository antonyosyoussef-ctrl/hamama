/**
 * useWallet — Story 12.5: Hamama Pay Wallet Ledger & Top-Up
 *
 * Fetches wallet balance + last 20 transactions.
 * Refetches on window focus so the balance is fresh after returning from the Paymob iframe.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { getWallet } from '@hamama/api-client'
import type { WalletResponse } from '@hamama/shared-types'
import { WALLET_KEYS } from '../constants/query-keys'

async function fetchWallet(): Promise<WalletResponse> {
  const auth = getAuth()
  const user = auth.currentUser
  if (!user) throw new Error('Not authenticated')
  const idToken = await user.getIdToken()
  return getWallet(idToken)
}

export function useWallet() {
  const query = useQuery<WalletResponse, Error>({
    queryKey: WALLET_KEYS.me,
    queryFn: fetchWallet,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  })

  return {
    balance: query.data?.balance ?? null,
    transactions: query.data?.transactions ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  }
}

/** Returns a function to imperatively invalidate and refetch the wallet. */
export function useInvalidateWallet() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: WALLET_KEYS.me })
    void qc.invalidateQueries({ queryKey: WALLET_KEYS.transactions })
  }
}
