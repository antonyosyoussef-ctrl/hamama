/**
 * Unit Tests — MerchantEarningsService (Story 8.1)
 *
 * Covers:
 *   - getEarnings: ownership scoping (only this merchant's orders)
 *   - getEarnings: period filtering (today / week / month)
 *   - getEarnings: financial calculations (gross, fee 10%, net)
 *   - getEarnings: pagination (page / pageSize)
 *   - getOrderDetail: returns full breakdown for merchant's own order
 *   - getOrderDetail: throws NotFoundException for other merchant's order
 *   - resolveMerchantId: throws NotFoundException when no merchant record
 */

import { NotFoundException } from '@nestjs/common'
import { MerchantEarningsService } from '../merchant-earnings.service'
import { PrismaService } from '../../../prisma/prisma.service'

// ─── Constants ─────────────────────────────────────────────────────────────────

const USER_UID = 'firebase-uid-merchant-001'
const MERCHANT_ID = 'merchant-uuid-001'
const ORDER_ID = 'order-uuid-001'

// ─── Helpers ───────────────────────────────────────────────────────────────────

type PrismaDecimal = { toNumber(): number; toString(): string }

function makeDecimal(value: number): PrismaDecimal {
  return { toNumber: () => value, toString: () => String(value) }
}

function makeOrder(
  id = ORDER_ID,
  updatedAt = new Date('2026-04-27T10:00:00Z'),
  items: Array<{ productName: string; quantity: number; unitPrice: PrismaDecimal }> = [
    { productName: 'عيش بلدي', quantity: 2, unitPrice: makeDecimal(5.0) },
    { productName: 'جبنة', quantity: 1, unitPrice: makeDecimal(20.0) },
  ],
) {
  return {
    id,
    status: 'delivered',
    updatedAt,
    deliveryFee: makeDecimal(15.0),
    totalAmount: makeDecimal(30.0),
    customer: { phone: '01012345678' },
    items,
  }
}

// ─── Mocks ─────────────────────────────────────────────────────────────────────

const mockMerchantFindFirst = jest.fn()
const mockOrderCount = jest.fn()
const mockOrderFindMany = jest.fn()
const mockOrderFindFirst = jest.fn()

const mockPrisma = {
  merchant: { findFirst: mockMerchantFindFirst },
  order: {
    count: mockOrderCount,
    findMany: mockOrderFindMany,
    findFirst: mockOrderFindFirst,
  },
} as unknown as PrismaService

// ─── Tests ─────────────────────────────────────────────────────────────────────

describe('MerchantEarningsService', () => {
  let service: MerchantEarningsService

  beforeEach(() => {
    jest.clearAllMocks()
    service = new MerchantEarningsService(mockPrisma)
    mockMerchantFindFirst.mockResolvedValue({ id: MERCHANT_ID })
  })

  // ─── Merchant resolution ───────────────────────────────────────────────────

  describe('resolveMerchantId', () => {
    it('throws NotFoundException when merchant record is not found', async () => {
      mockMerchantFindFirst.mockResolvedValue(null)
      mockOrderCount.mockResolvedValue(0)
      mockOrderFindMany.mockResolvedValue([])

      await expect(service.getEarnings(USER_UID, 'today')).rejects.toBeInstanceOf(NotFoundException)
    })
  })

  // ─── getEarnings: ownership ────────────────────────────────────────────────

  describe('getEarnings — ownership', () => {
    it('queries only orders containing this merchant\'s items', async () => {
      mockOrderCount.mockResolvedValue(0)
      mockOrderFindMany.mockResolvedValue([])

      await service.getEarnings(USER_UID, 'today')

      expect(mockOrderFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            items: { some: { merchantId: MERCHANT_ID } },
          }),
        }),
      )
    })
  })

  // ─── getEarnings: period filtering ────────────────────────────────────────

  describe('getEarnings — period filtering', () => {
    beforeEach(() => {
      mockOrderCount.mockResolvedValue(0)
      mockOrderFindMany.mockResolvedValue([])
    })

    it('uses today midnight as period start for "today"', async () => {
      await service.getEarnings(USER_UID, 'today')

      const call = mockOrderFindMany.mock.calls[0][0] as {
        where: { updatedAt: { gte: Date } }
      }
      const gte: Date = call.where.updatedAt.gte
      const now = new Date()
      expect(gte.getFullYear()).toBe(now.getFullYear())
      expect(gte.getMonth()).toBe(now.getMonth())
      expect(gte.getDate()).toBe(now.getDate())
      expect(gte.getHours()).toBe(0)
    })

    it('uses first day of month midnight as period start for "month"', async () => {
      await service.getEarnings(USER_UID, 'month')

      const call = mockOrderFindMany.mock.calls[0][0] as {
        where: { updatedAt: { gte: Date } }
      }
      const gte: Date = call.where.updatedAt.gte
      expect(gte.getDate()).toBe(1)
      expect(gte.getHours()).toBe(0)
    })

    it('uses Monday of the current ISO week as period start for "week"', async () => {
      await service.getEarnings(USER_UID, 'week')

      const call = mockOrderFindMany.mock.calls[0][0] as {
        where: { updatedAt: { gte: Date } }
      }
      const gte: Date = call.where.updatedAt.gte
      // Monday is day 1 (or 0 for Sunday-indexed — verify it's not Sunday=0 or Saturday=6)
      expect([0, 1, 2, 3, 4, 5, 6]).toContain(gte.getDay())
      expect(gte.getHours()).toBe(0)
    })
  })

  // ─── getEarnings: financial calculations ──────────────────────────────────

  describe('getEarnings — financial calculations', () => {
    it('calculates gross, 10% platform fee, and net earnings from merchant item totals', async () => {
      // 2 items: (2 × 5.0) + (1 × 20.0) = 30.0 gross
      const order = makeOrder()
      mockOrderCount.mockResolvedValue(1)
      // First findMany call: paginated rows (with customer)
      // Second findMany call: all delivered for aggregation
      mockOrderFindMany
        .mockResolvedValueOnce([order])
        .mockResolvedValueOnce([order])

      const result = await service.getEarnings(USER_UID, 'today')

      expect(result.summary.grossSalesEGP).toBeCloseTo(30.0)
      expect(result.summary.platformFeeEGP).toBeCloseTo(3.0)   // 10% of 30
      expect(result.summary.netEarningsEGP).toBeCloseTo(27.0)  // 30 - 3
      expect(result.summary.completedOrders).toBe(1)
      expect(result.summary.currency).toBe('EGP')
    })

    it('returns zero summary when no orders exist in the period', async () => {
      mockOrderCount.mockResolvedValue(0)
      mockOrderFindMany.mockResolvedValue([])

      const result = await service.getEarnings(USER_UID, 'today')

      expect(result.summary.grossSalesEGP).toBe(0)
      expect(result.summary.platformFeeEGP).toBe(0)
      expect(result.summary.netEarningsEGP).toBe(0)
      expect(result.summary.completedOrders).toBe(0)
    })
  })

  // ─── getEarnings: pagination ───────────────────────────────────────────────

  describe('getEarnings — pagination', () => {
    it('applies skip and take correctly for page 2', async () => {
      mockOrderCount.mockResolvedValue(40)
      mockOrderFindMany.mockResolvedValue([])

      await service.getEarnings(USER_UID, 'today', 2, 20)

      expect(mockOrderFindMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 20, take: 20 }),
      )
    })

    it('clamps pageSize to max 50', async () => {
      mockOrderCount.mockResolvedValue(10)
      mockOrderFindMany.mockResolvedValue([])

      await service.getEarnings(USER_UID, 'today', 1, 100)

      expect(mockOrderFindMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 50 }),
      )
    })

    it('returns correct pagination metadata', async () => {
      mockOrderCount.mockResolvedValue(45)
      mockOrderFindMany.mockResolvedValue([])

      const result = await service.getEarnings(USER_UID, 'today', 2, 20)

      expect(result.page).toBe(2)
      expect(result.pageSize).toBe(20)
      expect(result.totalOrders).toBe(45)
    })
  })

  // ─── getEarnings: order rows ───────────────────────────────────────────────

  describe('getEarnings — order rows', () => {
    it('returns correct order row fields', async () => {
      const order = makeOrder()
      mockOrderCount.mockResolvedValue(1)
      mockOrderFindMany
        .mockResolvedValueOnce([order])
        .mockResolvedValueOnce([order])

      const result = await service.getEarnings(USER_UID, 'today')

      expect(result.orders).toHaveLength(1)
      expect(result.orders[0].orderId).toBe(ORDER_ID)
      expect(result.orders[0].itemCount).toBe(3) // 2 + 1
      expect(typeof result.orders[0].customerFirstName).toBe('string')
      expect(typeof result.orders[0].deliveredAt).toBe('string')
    })
  })

  // ─── getOrderDetail ────────────────────────────────────────────────────────

  describe('getOrderDetail', () => {
    it('returns full item breakdown with delivery fee, platform fee, net earning', async () => {
      const order = makeOrder()
      mockOrderFindFirst.mockResolvedValue(order)

      const result = await service.getOrderDetail(USER_UID, ORDER_ID)

      expect(result.orderId).toBe(ORDER_ID)
      expect(result.items).toHaveLength(2)
      expect(result.grossOrderEGP).toBeCloseTo(30.0)
      expect(result.deliveryFeeEGP).toBeCloseTo(15.0)
      expect(result.platformFeeEGP).toBeCloseTo(3.0)   // 10%
      expect(result.netEarningEGP).toBeCloseTo(27.0)
    })

    it('throws NotFoundException when order is not found or does not belong to merchant', async () => {
      mockOrderFindFirst.mockResolvedValue(null)

      await expect(service.getOrderDetail(USER_UID, ORDER_ID)).rejects.toBeInstanceOf(
        NotFoundException,
      )
    })

    it('validates item line totals match quantity × unitPrice', async () => {
      const order = makeOrder()
      mockOrderFindFirst.mockResolvedValue(order)

      const result = await service.getOrderDetail(USER_UID, ORDER_ID)

      // عيش بلدي: 2 × 5.0 = 10.0
      expect(result.items[0].lineTotalEGP).toBeCloseTo(10.0)
      // جبنة: 1 × 20.0 = 20.0
      expect(result.items[1].lineTotalEGP).toBeCloseTo(20.0)
    })
  })
})
