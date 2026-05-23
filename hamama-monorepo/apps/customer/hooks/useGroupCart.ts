/**
 * useGroupCart — Story 11.3: Group Order — Shared Cart with Friends
 *
 * Hooks for creating, joining, managing items, and checking out a group cart.
 * Real-time sync: polls every 10s (Socket.IO stub — when WS packages installed,
 * polling will be replaced by group-cart:updated Socket.IO events).
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import {
  createGroupCart,
  getGroupCart,
  joinGroupCart,
  addGroupCartItem,
  removeGroupCartItem,
  checkoutGroupCart,
} from '@hamama/api-client'
import type {
  GroupCartResponse,
  CreateGroupCartResponse,
  JoinGroupCartResponse,
  AddGroupCartItemRequest,
  GroupCartItemMutationResponse,
  GroupCartCheckoutResponse,
} from '@hamama/shared-types'

const GROUP_CART_KEY = (token: string) => ['group-cart', token] as const

async function getIdToken(): Promise<string> {
  const auth = getAuth()
  const user = auth.currentUser
  if (!user) throw new Error('Not authenticated')
  return user.getIdToken()
}

/** Get live group cart state — polls every 10 seconds for real-time sync fallback */
export function useGroupCart(token: string | null) {
  return useQuery<GroupCartResponse, Error>({
    queryKey: GROUP_CART_KEY(token ?? ''),
    queryFn: async () => {
      const idToken = await getIdToken()
      return getGroupCart(idToken, token!)
    },
    enabled: !!token,
    refetchInterval: 10_000,  // polling fallback until Socket.IO is enabled
    staleTime: 5_000,
  })
}

/** Create a new group cart session — returns deep link for sharing */
export function useCreateGroupCart() {
  return useMutation<CreateGroupCartResponse, Error, void>({
    mutationFn: async () => {
      const idToken = await getIdToken()
      return createGroupCart(idToken)
    },
  })
}

/** Join a group cart via deep link token */
export function useJoinGroupCart() {
  const queryClient = useQueryClient()
  return useMutation<JoinGroupCartResponse, Error, string>({
    mutationFn: async (token) => {
      const idToken = await getIdToken()
      return joinGroupCart(idToken, token)
    },
    onSuccess: (_data, token) => {
      void queryClient.invalidateQueries({ queryKey: GROUP_CART_KEY(token) })
    },
  })
}

/** Add an item to the group cart */
export function useAddGroupCartItem(token: string) {
  const queryClient = useQueryClient()
  return useMutation<GroupCartItemMutationResponse, Error, AddGroupCartItemRequest>({
    mutationFn: async (payload) => {
      const idToken = await getIdToken()
      return addGroupCartItem(idToken, token, payload)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: GROUP_CART_KEY(token) })
    },
  })
}

/** Remove an item (own items only) from the group cart */
export function useRemoveGroupCartItem(token: string) {
  const queryClient = useQueryClient()
  return useMutation<GroupCartItemMutationResponse, Error, string>({
    mutationFn: async (itemId) => {
      const idToken = await getIdToken()
      return removeGroupCartItem(idToken, token, itemId)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: GROUP_CART_KEY(token) })
    },
  })
}

/** Checkout the group cart (creator only) */
export function useGroupCartCheckout(token: string) {
  const queryClient = useQueryClient()
  return useMutation<GroupCartCheckoutResponse, Error, { deliveryAddressId: string; paymentMethod: string }>({
    mutationFn: async (payload) => {
      const idToken = await getIdToken()
      return checkoutGroupCart(idToken, token, payload)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: GROUP_CART_KEY(token) })
    },
  })
}
