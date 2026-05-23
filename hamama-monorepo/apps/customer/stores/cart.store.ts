/**
 * Cart Store — Story 3.6 (full implementation, upgraded from Story 3.3 stub)
 *
 * Zustand store for the customer's shopping cart.
 * Persists to AsyncStorage so cart survives app restarts.
 *
 * CRITICAL: Cart state lives in Zustand ONLY — never in React Query.
 */
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/** MVP flat delivery fee — unified regardless of merchant count */
export const DELIVERY_FEE_EGP = 15.0

/** Maximum number of distinct merchants allowed in the cart */
export const MAX_MERCHANTS = 3

export interface CartItem {
  id: string
  productId: string
  merchantId: string
  quantity: number
  unitPrice: number
  productName: string
  merchantName: string
  /** Story 12.7: dark-store fulfillment fields */
  fulfillmentSource?: 'merchant' | 'hamama_dark_store'
  darkStoreNameAr?: string
}

interface CartStore {
  items: CartItem[]
  totalItems: number
  merchantCount: number
  subtotalByMerchant: Record<string, number>
  itemsTotal: number
  deliveryFee: number
  grandTotal: number

  /** Add item to cart. Returns false if 4th merchant would be added. */
  addItem: (item: CartItem) => boolean
  removeItem: (itemId: string) => void
  /** Adjust quantity by delta. If resulting qty < 1, item is removed. */
  updateQuantity: (productId: string, delta: number) => void
  /** Get items grouped by merchant */
  getItemsByMerchant: () => Map<string, CartItem[]>
  clear: () => void
}

function computeDerived(items: CartItem[]) {
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0)
  const merchants = new Set(items.map((item) => item.merchantId))
  const merchantCount = merchants.size

  const subtotalByMerchant: Record<string, number> = {}
  let itemsTotal = 0

  for (const item of items) {
    const lineTotal = item.quantity * item.unitPrice
    subtotalByMerchant[item.merchantId] =
      (subtotalByMerchant[item.merchantId] ?? 0) + lineTotal
    itemsTotal += lineTotal
  }

  const deliveryFee = items.length > 0 ? DELIVERY_FEE_EGP : 0
  const grandTotal = items.length > 0 ? itemsTotal + deliveryFee : 0

  return { totalItems, merchantCount, subtotalByMerchant, itemsTotal, deliveryFee, grandTotal }
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      totalItems: 0,
      merchantCount: 0,
      subtotalByMerchant: {},
      itemsTotal: 0,
      deliveryFee: 0,
      grandTotal: 0,

      addItem: (item) => {
        const state = get()
        const existingMerchants = new Set(state.items.map((i) => i.merchantId))
        const isNewMerchant = !existingMerchants.has(item.merchantId)

        // Enforce 3-merchant limit
        if (isNewMerchant && existingMerchants.size >= MAX_MERCHANTS) {
          return false
        }

        const existing = state.items.find((i) => i.productId === item.productId)
        let newItems: CartItem[]

        if (existing) {
          newItems = state.items.map((i) =>
            i.productId === item.productId
              ? { ...i, quantity: i.quantity + item.quantity }
              : i,
          )
        } else {
          newItems = [...state.items, item]
        }

        set({ items: newItems, ...computeDerived(newItems) })
        return true
      },

      removeItem: (itemId) =>
        set((state) => {
          const newItems = state.items.filter((i) => i.id !== itemId)
          return { items: newItems, ...computeDerived(newItems) }
        }),

      updateQuantity: (productId, delta) =>
        set((state) => {
          const item = state.items.find((i) => i.productId === productId)
          if (!item) return state

          const newQty = item.quantity + delta
          let newItems: CartItem[]

          if (newQty < 1) {
            // Remove item entirely
            newItems = state.items.filter((i) => i.productId !== productId)
          } else {
            newItems = state.items.map((i) =>
              i.productId === productId ? { ...i, quantity: newQty } : i,
            )
          }

          return { items: newItems, ...computeDerived(newItems) }
        }),

      getItemsByMerchant: () => {
        const state = get()
        const grouped = new Map<string, CartItem[]>()
        for (const item of state.items) {
          const existing = grouped.get(item.merchantId) ?? []
          existing.push(item)
          grouped.set(item.merchantId, existing)
        }
        return grouped
      },

      clear: () =>
        set({
          items: [],
          totalItems: 0,
          merchantCount: 0,
          subtotalByMerchant: {},
          itemsTotal: 0,
          deliveryFee: 0,
          grandTotal: 0,
        }),
    }),
    {
      name: 'hamama_cart',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
)
