/**
 * useReorder Hook — Story 3.7: One-Tap Reorder
 *
 * Handles the reorder mutation: calls backend, adds items to cart,
 * enforces 3-merchant limit, and compiles result for toast display.
 */
import { useState, useCallback } from 'react'
import { useMutation } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { reorderOrder } from '@hamama/api-client'
import { useCartStore } from '../stores/cart.store'
import type { ReorderResponse } from '@hamama/shared-types'

export interface ReorderResult {
  addedCount: number
  excludedCount: number
  merchantLimitExcluded: number
  substitutedCount: number
  allUnavailable: boolean
}

export interface UseReorderReturn {
  reorder: (orderId: string) => void
  isReordering: boolean
  result: ReorderResult | null
  error: Error | null
}

export function useReorder(): UseReorderReturn {
  const [result, setResult] = useState<ReorderResult | null>(null)
  const addItem = useCartStore((s) => s.addItem)

  const mutation = useMutation<ReorderResponse, Error, string>({
    mutationFn: async (orderId: string) => {
      const auth = getAuth()
      const idToken = await auth.currentUser!.getIdToken()
      return reorderOrder(idToken, orderId)
    },
    onSuccess: (response) => {
      let addedCount = 0
      let merchantLimitExcluded = 0

      // Add each available item to cart (respects 3-merchant limit)
      for (const item of response.addedItems) {
        const success = addItem({
          id: `${item.productId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: item.productId,
          merchantId: item.merchantId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          productName: item.productName,
          merchantName: item.merchantName,
        })

        if (success) {
          addedCount++
        } else {
          merchantLimitExcluded++
        }
      }

      const reorderResult: ReorderResult = {
        addedCount,
        excludedCount: response.excludedItems.length,
        merchantLimitExcluded,
        substitutedCount: response.substitutedMerchants.length,
        allUnavailable: response.addedItems.length === 0 && merchantLimitExcluded === 0,
      }

      setResult(reorderResult)
    },
  })

  const reorder = useCallback(
    (orderId: string) => {
      setResult(null)
      mutation.mutate(orderId)
    },
    [mutation],
  )

  return {
    reorder,
    isReordering: mutation.isPending,
    result,
    error: mutation.error,
  }
}
