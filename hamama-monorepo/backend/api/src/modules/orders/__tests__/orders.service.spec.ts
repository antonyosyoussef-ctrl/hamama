/**
 * Orders Service Tests — Story 3.7 + Story 4.3
 *
 * Tests reorder logic (availability, merchant substitution, security),
 * last-order-detail retrieval, and digital payment flows (4.3).
 */
import { Test, TestingModule } from '@nestjs/testing'
import { NotFoundException, BadRequestException } from '@nestjs/common'
import { OrdersService } from '../orders.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'

// ─── Mock helpers ─────────────────────────────────────────────────────────────

function makeMerchant(overrides: Record<string, unknown> = {}) {
  return {
    id: 'merchant-1',
    name: 'محل النور',
    isActive: true,
    neighborhoodId: 'nbr-1',
    ...overrides,
  }
}

function makeProduct(overrides: Record<string, unknown> = {}) {
  return {
    id: 'prod-1',
    name: 'لبن',
    category: 'dairy',
    isAvailable: true,
    price: 25.0,
    merchantId: 'merchant-1',
    neighborhoodId: 'nbr-1',
    merchant: makeMerchant(),
    ...overrides,
  }
}

function makeOrderItem(overrides: Record<string, unknown> = {}) {
  return {
    id: 'oi-1',
    productId: 'prod-1',
    productName: 'لبن',
    merchantId: 'merchant-1',
    quantity: 2,
    unitPrice: 25.0,
    product: makeProduct(),
    merchant: makeMerchant(),
    ...overrides,
  }
}

function makeOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: 'order-1',
    customerId: 'cust-1',
    neighborhoodId: 'nbr-1',
    status: 'delivered',
    totalAmount: 50.0,
    createdAt: new Date('2026-04-10T10:00:00Z'),
    items: [makeOrderItem()],
    ...overrides,
  }
}

// ─── Test suite ───────────────────────────────────────────────────────────────

describe('OrdersService', () => {
  let service: OrdersService
  let prisma: {
    order: { findUnique: jest.Mock; findFirst: jest.Mock; count: jest.Mock; create: jest.Mock; update: jest.Mock }
    product: { findFirst: jest.Mock; findMany: jest.Mock }
    orderItem: { createMany: jest.Mock }
    orderStatusHistory: { create: jest.Mock }
    customerAddress: { findUnique: jest.Mock }
    $transaction: jest.Mock
  }
  let fcmService: { sendToToken: jest.Mock }

  beforeEach(async () => {
    prisma = {
      order: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      product: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      orderItem: { createMany: jest.fn() },
      orderStatusHistory: { create: jest.fn() },
      customerAddress: { findUnique: jest.fn() },
      $transaction: jest.fn(),
    }

    fcmService = { sendToToken: jest.fn().mockResolvedValue(undefined) }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: FcmService, useValue: fcmService },
      ],
    }).compile()

    service = module.get<OrdersService>(OrdersService)
  })

  // ─── reorder() ────────────────────────────────────────────────────────────

  describe('reorder()', () => {
    it('returns all items in addedItems when all available', async () => {
      prisma.order.findUnique.mockResolvedValue(makeOrder())

      const result = await service.reorder('order-1', 'cust-1', 'nbr-1')

      expect(result.addedItems).toHaveLength(1)
      expect(result.addedItems[0].productName).toBe('لبن')
      expect(result.excludedItems).toHaveLength(0)
      expect(result.substitutedMerchants).toHaveLength(0)
    })

    it('excludes out-of-stock items with reason out_of_stock', async () => {
      const order = makeOrder({
        items: [
          makeOrderItem({
            product: makeProduct({ isAvailable: false }),
          }),
        ],
      })
      prisma.order.findUnique.mockResolvedValue(order)

      const result = await service.reorder('order-1', 'cust-1', 'nbr-1')

      expect(result.addedItems).toHaveLength(0)
      expect(result.excludedItems).toHaveLength(1)
      expect(result.excludedItems[0].reason).toBe('out_of_stock')
    })

    it('substitutes merchant when inactive and alternative found', async () => {
      const order = makeOrder({
        items: [
          makeOrderItem({
            merchant: makeMerchant({ isActive: false }),
          }),
        ],
      })
      prisma.order.findUnique.mockResolvedValue(order)

      const altProduct = makeProduct({
        id: 'prod-alt',
        merchantId: 'merchant-2',
        merchant: makeMerchant({ id: 'merchant-2', name: 'محل البركة' }),
        price: 27.0,
      })
      prisma.product.findFirst.mockResolvedValue(altProduct)

      const result = await service.reorder('order-1', 'cust-1', 'nbr-1')

      expect(result.addedItems).toHaveLength(1)
      expect(result.addedItems[0].merchantId).toBe('merchant-2')
      expect(result.substitutedMerchants).toHaveLength(1)
      expect(result.substitutedMerchants[0].originalMerchantId).toBe('merchant-1')
      expect(result.substitutedMerchants[0].newMerchantId).toBe('merchant-2')
    })

    it('excludes item when merchant inactive and no alternative', async () => {
      const order = makeOrder({
        items: [
          makeOrderItem({
            merchant: makeMerchant({ isActive: false }),
          }),
        ],
      })
      prisma.order.findUnique.mockResolvedValue(order)
      prisma.product.findFirst.mockResolvedValue(null)

      const result = await service.reorder('order-1', 'cust-1', 'nbr-1')

      expect(result.addedItems).toHaveLength(0)
      expect(result.excludedItems).toHaveLength(1)
      expect(result.excludedItems[0].reason).toBe('merchant_inactive')
    })

    it('excludes deleted products with reason product_deleted', async () => {
      const order = makeOrder({
        items: [
          makeOrderItem({
            product: null,
          }),
        ],
      })
      prisma.order.findUnique.mockResolvedValue(order)

      const result = await service.reorder('order-1', 'cust-1', 'nbr-1')

      expect(result.addedItems).toHaveLength(0)
      expect(result.excludedItems).toHaveLength(1)
      expect(result.excludedItems[0].reason).toBe('product_deleted')
    })

    it('returns empty addedItems when all items are unavailable', async () => {
      const order = makeOrder({
        items: [
          makeOrderItem({
            id: 'oi-1',
            product: makeProduct({ isAvailable: false }),
          }),
          makeOrderItem({
            id: 'oi-2',
            productId: 'prod-2',
            productName: 'جبنة',
            product: null,
          }),
        ],
      })
      prisma.order.findUnique.mockResolvedValue(order)

      const result = await service.reorder('order-1', 'cust-1', 'nbr-1')

      expect(result.addedItems).toHaveLength(0)
      expect(result.excludedItems).toHaveLength(2)
    })

    it('throws NotFoundException when order not found', async () => {
      prisma.order.findUnique.mockResolvedValue(null)

      await expect(
        service.reorder('nonexistent', 'cust-1', 'nbr-1'),
      ).rejects.toThrow(NotFoundException)
    })

    it('throws NotFoundException when order not owned by customer (security)', async () => {
      prisma.order.findUnique.mockResolvedValue(
        makeOrder({ customerId: 'other-customer' }),
      )

      await expect(
        service.reorder('order-1', 'cust-1', 'nbr-1'),
      ).rejects.toThrow(NotFoundException)
    })

    it('throws BadRequestException when order is not delivered', async () => {
      prisma.order.findUnique.mockResolvedValue(
        makeOrder({ status: 'pending' }),
      )

      await expect(
        service.reorder('order-1', 'cust-1', 'nbr-1'),
      ).rejects.toThrow(BadRequestException)
    })
  })

  // ─── getLastOrderDetail() ─────────────────────────────────────────────────

  describe('getLastOrderDetail()', () => {
    it('returns latest delivered order with items', async () => {
      prisma.order.findFirst.mockResolvedValue(makeOrder())

      const result = await service.getLastOrderDetail('cust-1')

      expect(result).not.toBeNull()
      expect(result!.orderId).toBe('order-1')
      expect(result!.items).toHaveLength(1)
      expect(result!.items[0].productName).toBe('لبن')
      expect(result!.totalAmount).toBe(50)
    })

    it('returns null when no delivered orders', async () => {
      prisma.order.findFirst.mockResolvedValue(null)

      const result = await service.getLastOrderDetail('cust-1')

      expect(result).toBeNull()
    })

    it('only queries delivered status orders', async () => {
      prisma.order.findFirst.mockResolvedValue(null)

      await service.getLastOrderDetail('cust-1')

      expect(prisma.order.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'delivered',
          }),
        }),
      )
    })
  })

  // ─── Story 4.3: confirmDigitalPayment() ──────────────────────────────────

  describe('confirmDigitalPayment()', () => {
    const mockOrder = {
      id: 'order-1',
      customerId: 'cust-1',
      paymentStatus: 'pending_payment',
    }

    it('updates paymentStatus to payment_confirmed and stores transaction ID', async () => {
      prisma.order.findUnique.mockResolvedValue(mockOrder)
      const txUpdate = jest.fn().mockResolvedValue({})
      const txHistoryCreate = jest.fn().mockResolvedValue({})
      prisma.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<void>) =>
        fn({ order: { update: txUpdate }, orderStatusHistory: { create: txHistoryCreate } }),
      )

      await service.confirmDigitalPayment('order-1', 'paymob-txn-123')

      expect(txUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'order-1' },
          data: expect.objectContaining({
            paymentStatus: 'payment_confirmed',
            paymobTransactionId: 'paymob-txn-123',
          }),
        }),
      )
    })

    it('creates status history entry on confirmation', async () => {
      prisma.order.findUnique.mockResolvedValue(mockOrder)
      const txUpdate = jest.fn().mockResolvedValue({})
      const txHistoryCreate = jest.fn().mockResolvedValue({})
      prisma.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<void>) =>
        fn({ order: { update: txUpdate }, orderStatusHistory: { create: txHistoryCreate } }),
      )

      await service.confirmDigitalPayment('order-1', 'paymob-txn-123')

      expect(txHistoryCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            orderId: 'order-1',
            changedBy: 'system',
          }),
        }),
      )
    })

    it('does nothing when order not found', async () => {
      prisma.order.findUnique.mockResolvedValue(null)

      await expect(service.confirmDigitalPayment('nonexistent', 'txn-123')).resolves.toBeUndefined()
      expect(prisma.$transaction).not.toHaveBeenCalled()
    })
  })

  // ─── Story 4.3: failDigitalPayment() ─────────────────────────────────────

  describe('failDigitalPayment()', () => {
    it('sets paymentStatus to payment_failed and status to cancelled', async () => {
      const txUpdate = jest.fn().mockResolvedValue({})
      const txHistoryCreate = jest.fn().mockResolvedValue({})
      prisma.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<void>) =>
        fn({ order: { update: txUpdate }, orderStatusHistory: { create: txHistoryCreate } }),
      )

      await service.failDigitalPayment('order-1')

      expect(txUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'order-1' },
          data: expect.objectContaining({
            paymentStatus: 'payment_failed',
            status: 'cancelled',
          }),
        }),
      )
    })

    it('creates cancellation status history entry', async () => {
      const txUpdate = jest.fn().mockResolvedValue({})
      const txHistoryCreate = jest.fn().mockResolvedValue({})
      prisma.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<void>) =>
        fn({ order: { update: txUpdate }, orderStatusHistory: { create: txHistoryCreate } }),
      )

      await service.failDigitalPayment('order-1')

      expect(txHistoryCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            orderId: 'order-1',
            toStatus: 'cancelled',
            changedBy: 'system',
          }),
        }),
      )
    })
  })
})
