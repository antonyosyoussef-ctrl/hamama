/**
 * useScheduledOrders — Story 11.2: Scheduled & Recurring Orders
 *
 * Hooks for creating, listing, updating, and cancelling scheduled orders.
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import {
  createScheduledOrder,
  getScheduledOrders,
  updateScheduledOrderTime,
  cancelScheduledOrder,
} from '@hamama/api-client'
import type {
  CreateScheduledOrderRequest,
  ScheduledOrderResponse,
  UpdateScheduledOrderRequest,
  CancelScheduledOrderResponse,
} from '@hamama/shared-types'

const SCHEDULED_ORDERS_KEY = ['scheduled-orders'] as const

async function getIdToken(): Promise<string> {
  const auth = getAuth()
  const user = auth.currentUser
  if (!user) throw new Error('Not authenticated')
  return user.getIdToken()
}

export function useScheduledOrders() {
  return useQuery<ScheduledOrderResponse[], Error>({
    queryKey: SCHEDULED_ORDERS_KEY,
    queryFn: async () => {
      const token = await getIdToken()
      return getScheduledOrders(token)
    },
    staleTime: 60_000,
  })
}

export function useCreateScheduledOrder() {
  const queryClient = useQueryClient()
  return useMutation<ScheduledOrderResponse, Error, CreateScheduledOrderRequest>({
    mutationFn: async (payload) => {
      const token = await getIdToken()
      return createScheduledOrder(token, payload)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SCHEDULED_ORDERS_KEY })
    },
  })
}

export function useUpdateScheduledOrderTime() {
  const queryClient = useQueryClient()
  return useMutation<ScheduledOrderResponse, Error, { id: string } & UpdateScheduledOrderRequest>({
    mutationFn: async ({ id, scheduledFor }) => {
      const token = await getIdToken()
      return updateScheduledOrderTime(token, id, { scheduledFor })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SCHEDULED_ORDERS_KEY })
    },
  })
}

export function useCancelScheduledOrder() {
  const queryClient = useQueryClient()
  return useMutation<CancelScheduledOrderResponse, Error, string>({
    mutationFn: async (id) => {
      const token = await getIdToken()
      return cancelScheduledOrder(token, id)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SCHEDULED_ORDERS_KEY })
    },
  })
}
