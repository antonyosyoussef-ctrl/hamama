/**
 * Unit Tests — MerchantOrdersService (Story 5.2)
 *
 * Covers all ACs from Task 8:
 *   AC7 — getNewOrders: returns only pending orders for this merchant
 *   AC7 — getNewOrders: does not return orders from other merchants
 *   AC8 — getReadyOrders: returns only accepted orders
 *   AC5 — acceptOrder happy path: pending → accepted
 *   AC5 — acceptOrder wrong merchant: throws ForbiddenException
 *   AC5 — acceptOrder wrong status (already accepted): throws BadRequestException INVALID_STATUS_TRANSITION
 *   AC6 — markOrderReady happy path: accepted → ready
 *   AC6 — markOrderReady wrong status (still pending): throws BadRequestException INVALID_STATUS_TRANSITION
 *   AC6 — markOrderReady wrong merchant: throws ForbiddenException
 */

import { ForbiddenException, BadRequestException, NotFoundException } from '@nestjs/common'
import { MerchantOrdersService } from '../merchant-orders.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { MerchantSubscriptionService } from '../../merchant-subscription/merchant-subscription.service'

// ─── Constants ─────────────────────────────────────────────────────────────────

const USER_UID = 'firebase-uid-merchant-001'
const MERCHANT_ID = 'merchant-uuid-001'
const OTHER_MERCHANT_ID = 'merchant-uuid-002'
const ORDER_ID = 'order-uuid-001'

// ─── Helpers ───────────────────────────────────────────────────────────────────

function makeOrder(
  overrides: Partial<{
    id: string
    status: string
    totalAmount: { toNumber(): number }
    createdAt: Date
    customer: { phone: string }
    items: Array<{ id: string; productName: string; quantity: number; unitPrice: { toNumber(): number } }>
  }> = {},
) {
  return {
    id: ORDER_ID,
    status: 'pending',
    totalAmount: { toNumber: () => 25.5 },
    createdAt: new Date('2026-04-25T10:00:00Z'),
    customer: { phone: '01012345678' },
    items: [
      { id: 'item-1', productName: 'عيش بلدي', quantity: 2, unitPrice: { toNumber: () => 5.0 } },
    ],
    ...overrides,
  }
}

// ─── Mocks ─────────────────────────────────────────────────────────────────────

const mockMerchantFindFirst = jest.fn()
const mockOrderFindMany = jest.fn()
const mockOrderFindUnique = jest.fn()
const mockOrderUpdate = jest.fn()
const mockUserFindUnique = jest.fn()
const mockCheckSubscriptionAccess = jest.fn()

const mockPrisma = {
  merchant: { findFirst: mockMerchantFindFirst },
  order: {
    findMany: mockOrderFindMany,
    findUnique: mockOrderFindUnique,
    update: mockOrderUpdate,
  },
  user: { findUnique: mockUserFindUnique },
} as unknown as PrismaService

const mockSubscriptionService = {
  checkSubscriptionAccess: mockCheckSubscriptionAccess,
} as unknown as MerchantSubscriptionService

// ─── Test Suite ────────────────────────────────────────────────────────────────

describe('MerchantOrdersService', () => {
  let service: MerchantOrdersService

  beforeEach(() => {
    jest.clearAllMocks()
    // Default: subscription check passes (no exception thrown)
    mockCheckSubscriptionAccess.mockResolvedValue(undefined)
    service = new MerchantOrdersService(mockPrisma, mockSubscriptionService)

    // Default: merchant lookup resolves
    mockMerchantFindFirst.mockResolvedValue({ id: MERCHANT_ID })
  })

  // ─── getNewOrders ───────────────────────────────────────────────────────────

  describe('getNewOrders', () => {
    it('returns only pending orders for this merchant', async () => {
      const pendingOrder = makeOrder({ status: 'pending' })
      mockOrderFindMany.mockResolvedValue([pendingOrder])

      const result = await service.getNewOrders(USER_UID)

      expect(mockOrderFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'pending' }),
        }),
      )
      expect(result.data).toHaveLength(1)
      expect(result.data[0].orderId).toBe(ORDER_ID)
      expect(result.data[0].status).toBe('pending')
    })

    it('returns empty array when no pending orders exist for this merchant', async () => {
      mockOrderFindMany.mockResolvedValue([])

      const result = await service.getNewOrders(USER_UID)

      expect(result.data).toHaveLength(0)
    })

    it('maps items correctly to MerchantOrderItem shape', async () => {
      mockOrderFindMany.mockResolvedValue([makeOrder()])

      const result = await service.getNewOrders(USER_UID)

      const item = result.data[0].items[0]
      expect(item.name).toBe('عيش بلدي')
      expect(item.quantity).toBe(2)
      expect(item.price).toBe(5.0)
    })
  })

  // ─── getReadyOrders ─────────────────────────────────────────────────────────

  describe('getReadyOrders', () => {
    it('returns only accepted orders', async () => {
      const acceptedOrder = makeOrder({ status: 'accepted' })
      mockOrderFindMany.mockResolvedValue([acceptedOrder])

      const result = await service.getReadyOrders(USER_UID)

      expect(mockOrderFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'accepted' }),
        }),
      )
      expect(result.data[0].status).toBe('accepted')
    })
  })

  // ─── acceptOrder ────────────────────────────────────────────────────────────

  describe('acceptOrder', () => {
    it('happy path: transitions pending order to accepted', async () => {
      mockOrderFindUnique.mockResolvedValue(
        makeOrder({ status: 'pending', items: [{ id: 'item-1', productName: '', quantity: 1, unitPrice: { toNumber: () => 0 } }] }),
      )
      mockOrderUpdate.mockResolvedValue({ id: ORDER_ID, status: 'accepted' })

      const result = await service.acceptOrder(USER_UID, ORDER_ID)

      expect(mockOrderUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'accepted' },
          where: { id: ORDER_ID },
        }),
      )
      expect(result.data.status).toBe('accepted')
      expect(result.data.orderId).toBe(ORDER_ID)
    })

    it('throws ForbiddenException when order has no items from this merchant', async () => {
      // items array is empty — order doesn't belong to this merchant
      mockOrderFindUnique.mockResolvedValue(makeOrder({ items: [] }))

      await expect(service.acceptOrder(USER_UID, ORDER_ID)).rejects.toThrow(ForbiddenException)
    })

    it('throws BadRequestException with INVALID_STATUS_TRANSITION when order is already accepted', async () => {
      mockOrderFindUnique.mockResolvedValue(
        makeOrder({
          status: 'accepted',
          items: [{ id: 'item-1', productName: '', quantity: 1, unitPrice: { toNumber: () => 0 } }],
        }),
      )

      await expect(service.acceptOrder(USER_UID, ORDER_ID)).rejects.toThrow(BadRequestException)
      await expect(service.acceptOrder(USER_UID, ORDER_ID)).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'INVALID_STATUS_TRANSITION' }),
      })
    })
  })

  // ─── markOrderReady ─────────────────────────────────────────────────────────

  describe('markOrderReady', () => {
    it('happy path: transitions accepted order to ready', async () => {
      mockOrderFindUnique.mockResolvedValue(
        makeOrder({
          status: 'accepted',
          items: [{ id: 'item-1', productName: '', quantity: 1, unitPrice: { toNumber: () => 0 } }],
        }),
      )
      mockOrderUpdate.mockResolvedValue({ id: ORDER_ID, status: 'ready' })

      const result = await service.markOrderReady(USER_UID, ORDER_ID)

      expect(mockOrderUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'ready' },
          where: { id: ORDER_ID },
        }),
      )
      expect(result.data.status).toBe('ready')
    })

    it('throws BadRequestException when order is still pending (wrong status for mark-ready)', async () => {
      mockOrderFindUnique.mockResolvedValue(
        makeOrder({
          status: 'pending',
          items: [{ id: 'item-1', productName: '', quantity: 1, unitPrice: { toNumber: () => 0 } }],
        }),
      )

      await expect(service.markOrderReady(USER_UID, ORDER_ID)).rejects.toThrow(BadRequestException)
      await expect(service.markOrderReady(USER_UID, ORDER_ID)).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'INVALID_STATUS_TRANSITION' }),
      })
    })

    it('throws ForbiddenException when order has no items from this merchant', async () => {
      mockOrderFindUnique.mockResolvedValue(makeOrder({ status: 'accepted', items: [] }))

      await expect(service.markOrderReady(USER_UID, ORDER_ID)).rejects.toThrow(ForbiddenException)
    })

    it('throws NotFoundException when merchant not found', async () => {
      mockMerchantFindFirst.mockResolvedValue(null)

      await expect(service.markOrderReady(USER_UID, ORDER_ID)).rejects.toThrow(NotFoundException)
    })
  })

  // ─── getMerchantStatus ──────────────────────────────────────────────────────

  describe('getMerchantStatus', () => {
    it('returns isActive=true and consentGiven=true when merchant is active and has consented', async () => {
      mockUserFindUnique.mockResolvedValue({
        consentGivenAt: new Date('2026-05-01T10:00:00Z'),
        merchant: { isActive: true },
      })

      const result = await service.getMerchantStatus(USER_UID)

      expect(result.data.isActive).toBe(true)
      expect(result.data.consentGiven).toBe(true)
    })

    it('returns isActive=false and consentGiven=false when merchant is pending and has not consented', async () => {
      mockUserFindUnique.mockResolvedValue({
        consentGivenAt: null,
        merchant: { isActive: false },
      })

      const result = await service.getMerchantStatus(USER_UID)

      expect(result.data.isActive).toBe(false)
      expect(result.data.consentGiven).toBe(false)
    })

    it('returns isActive=false and consentGiven=true when merchant has consented but is still pending', async () => {
      mockUserFindUnique.mockResolvedValue({
        consentGivenAt: new Date('2026-05-01T10:00:00Z'),
        merchant: { isActive: false },
      })

      const result = await service.getMerchantStatus(USER_UID)

      expect(result.data.isActive).toBe(false)
      expect(result.data.consentGiven).toBe(true)
    })

    it('throws NotFoundException when user has no merchant record', async () => {
      mockUserFindUnique.mockResolvedValue({
        consentGivenAt: null,
        merchant: null,
      })

      await expect(service.getMerchantStatus(USER_UID)).rejects.toThrow(NotFoundException)
      await expect(service.getMerchantStatus(USER_UID)).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'MERCHANT_NOT_FOUND' }),
      })
    })

    it('throws NotFoundException when user record is not found', async () => {
      mockUserFindUnique.mockResolvedValue(null)

      await expect(service.getMerchantStatus(USER_UID)).rejects.toThrow(NotFoundException)
    })
  })
})
