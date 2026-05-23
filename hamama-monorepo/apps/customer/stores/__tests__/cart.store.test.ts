/**
 * Cart Store unit tests — Story 3.6 AC1–AC5, AC7, AC8
 *
 * Tests the full Zustand cart store implementation.
 */
import { useCartStore, DELIVERY_FEE_EGP, type CartItem } from '../cart.store'

// Reset store state before each test
beforeEach(() => {
  useCartStore.setState({
    items: [],
    totalItems: 0,
    merchantCount: 0,
    subtotalByMerchant: {},
    itemsTotal: 0,
    deliveryFee: 0,
    grandTotal: 0,
  })
})

function makeItem(overrides: Partial<CartItem> = {}): CartItem {
  return {
    id: 'item-1',
    productId: 'prod-1',
    merchantId: 'merch-1',
    quantity: 1,
    unitPrice: 25.0,
    productName: 'حليب طازج',
    merchantName: 'سوبر ماركت النور',
    ...overrides,
  }
}

describe('Cart Store', () => {
  describe('addItem', () => {
    it('adds a new item and recalculates totals', () => {
      const result = useCartStore.getState().addItem(makeItem())

      expect(result).toBe(true)
      const state = useCartStore.getState()
      expect(state.items).toHaveLength(1)
      expect(state.totalItems).toBe(1)
      expect(state.merchantCount).toBe(1)
      expect(state.itemsTotal).toBe(25.0)
      expect(state.grandTotal).toBe(25.0 + DELIVERY_FEE_EGP)
    })

    it('increments quantity for existing product', () => {
      useCartStore.getState().addItem(makeItem())
      useCartStore.getState().addItem(makeItem({ id: 'item-1b' }))

      const state = useCartStore.getState()
      expect(state.items).toHaveLength(1)
      expect(state.items[0]!.quantity).toBe(2)
      expect(state.totalItems).toBe(2)
      expect(state.itemsTotal).toBe(50.0)
    })

    it('blocks 4th merchant and returns false', () => {
      useCartStore.getState().addItem(makeItem({ id: 'i1', productId: 'p1', merchantId: 'm1' }))
      useCartStore.getState().addItem(makeItem({ id: 'i2', productId: 'p2', merchantId: 'm2' }))
      useCartStore.getState().addItem(makeItem({ id: 'i3', productId: 'p3', merchantId: 'm3' }))

      const result = useCartStore
        .getState()
        .addItem(makeItem({ id: 'i4', productId: 'p4', merchantId: 'm4' }))

      expect(result).toBe(false)
      expect(useCartStore.getState().items).toHaveLength(3)
      expect(useCartStore.getState().merchantCount).toBe(3)
    })

    it('allows adding from existing merchant when at 3 merchants', () => {
      useCartStore.getState().addItem(makeItem({ id: 'i1', productId: 'p1', merchantId: 'm1' }))
      useCartStore.getState().addItem(makeItem({ id: 'i2', productId: 'p2', merchantId: 'm2' }))
      useCartStore.getState().addItem(makeItem({ id: 'i3', productId: 'p3', merchantId: 'm3' }))

      const result = useCartStore
        .getState()
        .addItem(makeItem({ id: 'i4', productId: 'p4', merchantId: 'm1' }))

      expect(result).toBe(true)
      expect(useCartStore.getState().items).toHaveLength(4)
    })
  })

  describe('updateQuantity', () => {
    it('increments quantity and updates totals', () => {
      useCartStore.getState().addItem(makeItem())
      useCartStore.getState().updateQuantity('prod-1', +1)

      const state = useCartStore.getState()
      expect(state.items[0]!.quantity).toBe(2)
      expect(state.totalItems).toBe(2)
      expect(state.itemsTotal).toBe(50.0)
    })

    it('decrements to 0 removes item', () => {
      useCartStore.getState().addItem(makeItem())
      useCartStore.getState().updateQuantity('prod-1', -1)

      const state = useCartStore.getState()
      expect(state.items).toHaveLength(0)
      expect(state.totalItems).toBe(0)
      expect(state.grandTotal).toBe(0)
    })
  })

  describe('removeItem', () => {
    it('removes item and recalculates', () => {
      useCartStore.getState().addItem(makeItem())
      useCartStore.getState().removeItem('item-1')

      const state = useCartStore.getState()
      expect(state.items).toHaveLength(0)
      expect(state.totalItems).toBe(0)
    })

    it('removing last item from merchant decreases merchantCount', () => {
      useCartStore.getState().addItem(makeItem({ id: 'i1', productId: 'p1', merchantId: 'm1' }))
      useCartStore.getState().addItem(makeItem({ id: 'i2', productId: 'p2', merchantId: 'm2' }))

      useCartStore.getState().removeItem('i2')

      expect(useCartStore.getState().merchantCount).toBe(1)
    })
  })

  describe('clear', () => {
    it('resets all state', () => {
      useCartStore.getState().addItem(makeItem())
      useCartStore.getState().clear()

      const state = useCartStore.getState()
      expect(state.items).toHaveLength(0)
      expect(state.totalItems).toBe(0)
      expect(state.merchantCount).toBe(0)
      expect(state.itemsTotal).toBe(0)
      expect(state.deliveryFee).toBe(0)
      expect(state.grandTotal).toBe(0)
      expect(state.subtotalByMerchant).toEqual({})
    })
  })

  describe('subtotalByMerchant', () => {
    it('calculates correct per-merchant subtotals', () => {
      useCartStore.getState().addItem(makeItem({
        id: 'i1', productId: 'p1', merchantId: 'm1', unitPrice: 10, quantity: 2,
        merchantName: 'Shop A',
      }))
      useCartStore.getState().addItem(makeItem({
        id: 'i2', productId: 'p2', merchantId: 'm2', unitPrice: 15, quantity: 1,
        merchantName: 'Shop B',
      }))

      const state = useCartStore.getState()
      expect(state.subtotalByMerchant['m1']).toBe(20)
      expect(state.subtotalByMerchant['m2']).toBe(15)
    })
  })

  describe('grandTotal', () => {
    it('equals itemsTotal + deliveryFee when cart has items', () => {
      useCartStore.getState().addItem(makeItem({ unitPrice: 30 }))

      const state = useCartStore.getState()
      expect(state.itemsTotal).toBe(30)
      expect(state.deliveryFee).toBe(DELIVERY_FEE_EGP)
      expect(state.grandTotal).toBe(30 + DELIVERY_FEE_EGP)
    })

    it('is 0 when cart is empty', () => {
      const state = useCartStore.getState()
      expect(state.grandTotal).toBe(0)
      expect(state.deliveryFee).toBe(0)
    })
  })

  describe('getItemsByMerchant', () => {
    it('groups items correctly by merchantId', () => {
      useCartStore.getState().addItem(makeItem({ id: 'i1', productId: 'p1', merchantId: 'm1' }))
      useCartStore.getState().addItem(makeItem({ id: 'i2', productId: 'p2', merchantId: 'm1' }))
      useCartStore.getState().addItem(makeItem({ id: 'i3', productId: 'p3', merchantId: 'm2' }))

      const grouped = useCartStore.getState().getItemsByMerchant()
      expect(grouped.get('m1')).toHaveLength(2)
      expect(grouped.get('m2')).toHaveLength(1)
    })
  })
})
