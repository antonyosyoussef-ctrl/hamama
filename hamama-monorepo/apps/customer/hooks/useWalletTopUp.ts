/**
 * useWalletTopUp — Story 12.5: Hamama Pay Wallet Ledger & Top-Up
 *
 * Mutation to initiate a top-up session. Returns { paymobIframeUrl, internalRef }.
 * After the WebView closes, call invalidateWallet() so balance refreshes.
 */
import { useMutation } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { topUpWallet } from '@hamama/api-client'
import type { WalletTopUpResponse } from '@hamama/shared-types'

async function initiateTopUp(amountEgp: number): Promise<WalletTopUpResponse> {
  const auth = getAuth()
  const user = auth.currentUser
  if (!user) throw new Error('Not authenticated')
  const idToken = await user.getIdToken()
  return topUpWallet(idToken, amountEgp)
}

export function useWalletTopUp() {
  return useMutation<WalletTopUpResponse, Error, number>({
    mutationFn: initiateTopUp,
  })
}
